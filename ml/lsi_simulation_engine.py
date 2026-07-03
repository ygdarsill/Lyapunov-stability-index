"""
LSI Two-Wheeler Physics Simulation Engine
==========================================
Generates synthetic telemetry data using the Lyapunov Stability Index (LSI)
methodology described in the project PDF.

Core formulas implemented:
  State vector:  x(t) = [θ, θ̇, δ, δ̇, ψ̇, v]
  Lyapunov fn:   V(x) = w1·θ² + w2·θ̇² + w3·δ² + w4·δ̇² + w5·ψ̇² + w6·(v-v*)²
  Risk signal:   dV/dt  →  STABLE(<-0.5) / NEUTRAL([-0.5,8]) / CRITICAL(>8)
  EKF:           fuses noisy IMU + GPS + Hall sensor to estimate clean state
  ABS injection: dV/dt_injected = dV/dt_measured + k_abs·brake_bar·(1 + |θ|/30°)
"""

import numpy as np
import pandas as pd
from dataclasses import dataclass, field
from typing import Optional
import json

# ─────────────────────────────────────────
#  CONSTANTS & WEIGHTS  (from PDF)
# ─────────────────────────────────────────
W1 = 2.5   # lean angle        – highest lean contribution
W2 = 1.2   # lean rate
W3 = 1.0   # steer angle
W4 = 0.8   # steer rate
W5 = 3.1   # yaw rate          – highest crash correlation (PDF)
W6 = 0.6   # speed deviation

V_STAR = 40.0          # equilibrium speed (km/h)
DT     = 0.01          # 10 ms  →  100 Hz loop (PDF)

# Stability thresholds (PDF reliability logic)
STABLE_THRESH   = -0.5
CRITICAL_THRESH =  8.0

# ABS injection constants
K_ABS = 2.4            # ABS gain coefficient

# ─────────────────────────────────────────
#  SCENARIO DEFINITIONS
# ─────────────────────────────────────────
SCENARIOS = {
    "cruise": {
        "description": "Steady highway cruise — system converging to equilibrium",
        "theta_0": 3.0, "theta_dot_0": 0.5, "delta_0": 2.0,
        "delta_dot_0": 0.3, "psi_dot_0": 5.0, "v_0": 55.0,
        "disturbance_scale": 0.05, "duration_s": 10.0,
        "abs_trigger": False
    },
    "sharp_corner": {
        "description": "Sharp cornering — lean and yaw elevated, neutral zone",
        "theta_0": 25.0, "theta_dot_0": 8.0, "delta_0": 12.0,
        "delta_dot_0": 4.0, "psi_dot_0": 22.0, "v_0": 38.0,
        "disturbance_scale": 0.15, "duration_s": 5.0,
        "abs_trigger": False
    },
    "emergency_swerve": {
        "description": "55 km/h emergency swerve — replicates PDF simulation",
        "theta_0": 8.0, "theta_dot_0": 28.0, "delta_0": 6.0,
        "delta_dot_0": 14.0, "psi_dot_0": 12.0, "v_0": 55.0,
        "disturbance_scale": 0.3, "duration_s": 3.0,
        "abs_trigger": True
    },
    "fatigue": {
        "description": "Fatigue pattern — small repeated yaw corrections, no threshold crossing",
        "theta_0": 6.0, "theta_dot_0": 2.0, "delta_0": 5.0,
        "delta_dot_0": 1.5, "psi_dot_0": 9.0, "v_0": 50.0,
        "disturbance_scale": 0.25, "duration_s": 15.0,
        "abs_trigger": False
    },
    "gentle_brake": {
        "description": "Controlled braking on a straight — returning to stable",
        "theta_0": 4.0, "theta_dot_0": 1.0, "delta_0": 2.5,
        "delta_dot_0": 0.5, "psi_dot_0": 4.0, "v_0": 65.0,
        "disturbance_scale": 0.08, "duration_s": 6.0,
        "abs_trigger": False
    }
}


# ─────────────────────────────────────────
#  EXTENDED KALMAN FILTER (EKF)
# ─────────────────────────────────────────
class ExtendedKalmanFilter:
    """
    EKF that fuses noisy IMU + GPS + Hall sensor measurements
    to estimate the clean state vector x(t) = [θ, θ̇, δ, δ̇, ψ̇, v].

    State transition: linear constant-velocity model (F ≈ I + dt·A)
    Measurement:      direct observation with sensor noise
    """

    def __init__(self):
        n = 6  # state dimension

        # State estimate and covariance
        self.x = np.zeros(n)
        self.P = np.eye(n) * 0.5

        # Process noise Q  (how much the true state drifts per step)
        self.Q = np.diag([
            0.02,   # θ  process noise
            0.10,   # θ̇
            0.015,  # δ
            0.08,   # δ̇
            0.12,   # ψ̇
            0.05    # v
        ])

        # Measurement noise R  (IMU / GPS / Hall sensor specs)
        # IMU gyro: ±0.05 °/s RMS | GPS speed: ±0.3 km/h | Hall: ±0.1 rpm
        self.R = np.diag([
            0.08,   # θ  (IMU accelerometer-derived)
            0.15,   # θ̇  (IMU gyro)
            0.06,   # δ  (steering encoder / IMU)
            0.12,   # δ̇
            0.10,   # ψ̇  (IMU gyro — yaw axis)
            0.30    # v  (Hall sensor / GPS)
        ])

        # Measurement matrix H — direct observation
        self.H = np.eye(n)
        self.I = np.eye(n)

    def initialize(self, x0: np.ndarray):
        self.x = x0.copy()
        self.P = np.eye(6) * 0.5

    def state_transition(self, x: np.ndarray, dt: float) -> np.ndarray:
        """
        Simple linearised bicycle dynamics:
          θ  += θ̇ · dt
          δ  += δ̇ · dt
          ψ̇ damps toward equilibrium (yaw damping)
          v  damps toward v_star (throttle model)
        """
        x_new = x.copy()
        x_new[0] += x[1] * dt                          # θ  += θ̇·dt
        x_new[1] *= (1 - 0.08 * dt)                    # θ̇ damps
        x_new[2] += x[3] * dt                          # δ  += δ̇·dt
        x_new[3] *= (1 - 0.10 * dt)                    # δ̇ damps
        x_new[4] *= (1 - 0.06 * dt)                    # ψ̇ damps
        x_new[5] += (V_STAR - x[5]) * 0.02 * dt       # v → v*
        return x_new

    def jacobian_F(self, x: np.ndarray, dt: float) -> np.ndarray:
        """Linearised state-transition Jacobian"""
        F = np.eye(6)
        F[0, 1] = dt      # ∂θ_new/∂θ̇
        F[1, 1] = 1 - 0.08 * dt
        F[2, 3] = dt
        F[3, 3] = 1 - 0.10 * dt
        F[4, 4] = 1 - 0.06 * dt
        F[5, 5] = 1 + (V_STAR - x[5]) * 0.02 * dt   # ∂v_new/∂v approx
        return F

    def predict(self, dt: float):
        F = self.jacobian_F(self.x, dt)
        self.x = self.state_transition(self.x, dt)
        self.P = F @ self.P @ F.T + self.Q

    def update(self, z: np.ndarray):
        """z = noisy measurement vector [θ_m, θ̇_m, δ_m, δ̇_m, ψ̇_m, v_m]"""
        y = z - self.H @ self.x                        # innovation
        S = self.H @ self.P @ self.H.T + self.R        # innovation covariance
        K = self.P @ self.H.T @ np.linalg.inv(S)       # Kalman gain
        self.x = self.x + K @ y
        self.P = (self.I - K @ self.H) @ self.P

    def get_state(self) -> np.ndarray:
        return self.x.copy()


# ─────────────────────────────────────────
#  LYAPUNOV ENGINE
# ─────────────────────────────────────────
def lyapunov_V(state: np.ndarray, v_star: float = V_STAR) -> float:
    """
    V(x) = w1·θ² + w2·θ̇² + w3·δ² + w4·δ̇² + w5·ψ̇² + w6·(v-v*)²

    Converts angles to radians for the energy calculation,
    speed deviation is in km/h.
    """
    theta, theta_dot, delta, delta_dot, psi_dot, v = state
    deg2rad = np.pi / 180.0

    V = (W1 * (theta * deg2rad) ** 2
       + W2 * (theta_dot * deg2rad) ** 2
       + W3 * (delta * deg2rad) ** 2
       + W4 * (delta_dot * deg2rad) ** 2
       + W5 * (psi_dot * deg2rad) ** 2
       + W6 * ((v - v_star) / v_star) ** 2)
    return float(V)


def lyapunov_dVdt(V_now: float, V_prev: float, dt: float) -> float:
    """Finite-difference derivative of V"""
    return (V_now - V_prev) / dt


def classify_state(dvdt: float) -> str:
    """PDF reliability logic thresholds"""
    if dvdt < STABLE_THRESH:
        return "STABLE"
    elif dvdt > CRITICAL_THRESH:
        return "CRITICAL"
    else:
        return "NEUTRAL"


def lsi_score(dvdt: float) -> float:
    """
    Map dV/dt → 0–10 score (10 = perfectly stable, 0 = maximally critical).
    Uses a sigmoid-like decay.
    """
    if dvdt < STABLE_THRESH:
        # Stable zone: score between 7 and 10
        return float(np.clip(10.0 + dvdt * 1.0, 7.0, 10.0))
    elif dvdt > CRITICAL_THRESH:
        # Critical zone: score between 0 and 3
        return float(np.clip(3.0 - (dvdt - CRITICAL_THRESH) * 0.2, 0.0, 3.0))
    else:
        # Neutral zone: score between 3 and 7
        normalised = (dvdt - STABLE_THRESH) / (CRITICAL_THRESH - STABLE_THRESH)
        return float(7.0 - 4.0 * normalised)


# ─────────────────────────────────────────
#  ABS TRIGGER INJECTION  (PDF formula)
# ─────────────────────────────────────────
def abs_injection(dvdt_measured: float,
                  k_abs: float,
                  brake_bar: float,
                  theta_deg: float) -> float:
    """
    dV/dt_injected = dV/dt_measured + k_abs · brake_bar · (1 + |θ|/30°)

    brake_bar: normalised brake pressure [0, 1]
    """
    return dvdt_measured + k_abs * brake_bar * (1 + abs(theta_deg) / 30.0)


# ─────────────────────────────────────────
#  SENSOR NOISE MODELS
# ─────────────────────────────────────────
def add_sensor_noise(true_state: np.ndarray,
                     tier: int = 1,
                     rng: Optional[np.random.Generator] = None) -> np.ndarray:
    """
    Tier 1 (OBD+IMU): low noise
    Tier 2 (dedicated IMU, no CAN): moderate noise
    Tier 3 (phone IMU): high noise
    """
    if rng is None:
        rng = np.random.default_rng()

    noise_scales = {
        1: np.array([0.08, 0.15, 0.06, 0.12, 0.10, 0.30]),
        2: np.array([0.25, 0.40, 0.18, 0.35, 0.30, 0.60]),
        3: np.array([0.60, 0.90, 0.45, 0.80, 0.70, 1.20]),
    }
    noise = rng.normal(0, noise_scales[tier])
    return true_state + noise


# ─────────────────────────────────────────
#  SCENARIO DYNAMICS
# ─────────────────────────────────────────
def scenario_disturbance(t: float,
                         scenario_name: str,
                         rng: np.random.Generator) -> np.ndarray:
    """
    Returns a 6-element disturbance vector applied to the true state
    at each time step to simulate scenario-specific dynamics.
    """
    sc = SCENARIOS[scenario_name]
    scale = sc["disturbance_scale"]

    if scenario_name == "cruise":
        # Gentle random road bumps
        d = rng.normal(0, scale, 6) * np.array([1, 1, 0.5, 0.5, 0.8, 0.3])

    elif scenario_name == "sharp_corner":
        # Sustained lateral force during corner
        lean_push = 2.0 * np.sin(2 * np.pi * t / 3.0)
        d = rng.normal(0, scale, 6)
        d[0] += lean_push        # θ push
        d[4] += lean_push * 0.8  # ψ̇ coupling

    elif scenario_name == "emergency_swerve":
        # Sudden large countersteer impulse at t ≈ 0.1s (PDF: t=0.1s)
        impulse = 20.0 * np.exp(-((t - 0.1) ** 2) / 0.005)
        d = rng.normal(0, scale, 6)
        d[0] += impulse           # θ spike
        d[1] += impulse * 3.0    # θ̇ spike (fast lean acceleration)
        d[4] += impulse * 1.5    # ψ̇ spike

    elif scenario_name == "fatigue":
        # Small repeated yaw oscillations (micro-corrections)
        freq = 1.8  # Hz — characteristic fatigue frequency
        correction = 1.5 * np.sin(2 * np.pi * freq * t)
        d = rng.normal(0, scale, 6)
        d[4] += correction        # ψ̇ oscillation
        d[2] += correction * 0.4  # δ coupling

    elif scenario_name == "gentle_brake":
        # Decelerating — speed drops, slight pitch
        brake = 2.0 * np.exp(-t * 0.3)
        d = rng.normal(0, scale, 6)
        d[5] -= brake * 0.8       # v decreasing
        d[0] += brake * 0.3       # slight nose-dive lean

    else:
        d = rng.normal(0, scale, 6)

    return d


# ─────────────────────────────────────────
#  MAIN SIMULATION LOOP
# ─────────────────────────────────────────
def simulate_scenario(scenario_name: str,
                      tier: int = 1,
                      seed: int = 42) -> pd.DataFrame:
    """
    Run the full 100 Hz simulation pipeline for a given scenario.

    Pipeline (mirrors PDF Figure 3 — Real-Time Operation):
      01. True state evolved with scenario dynamics
      02. Sensor noise added (tier-dependent)
      03. EKF fuses noisy measurement → clean estimate
      04. Lyapunov engine computes V(x) and dV/dt
      05. ABS injection applied if scenario triggers it
      06. State classified, LSI score computed
      07. All signals logged to DataFrame

    Returns:
      pd.DataFrame with columns:
        t, theta, theta_dot, delta, delta_dot, psi_dot, v,
        theta_ekf, theta_dot_ekf, delta_ekf, delta_dot_ekf, psi_dot_ekf, v_ekf,
        V, dVdt, dVdt_injected, lsi_score, state_class,
        brake_bar, abs_active, scenario, tier
    """
    if scenario_name not in SCENARIOS:
        raise ValueError(f"Unknown scenario '{scenario_name}'. "
                         f"Choose from: {list(SCENARIOS.keys())}")

    sc   = SCENARIOS[scenario_name]
    rng  = np.random.default_rng(seed)
    ekf  = ExtendedKalmanFilter()

    # Initial true state
    x0 = np.array([
        sc["theta_0"], sc["theta_dot_0"],
        sc["delta_0"], sc["delta_dot_0"],
        sc["psi_dot_0"], sc["v_0"]
    ], dtype=float)
    ekf.initialize(x0)

    n_steps = int(sc["duration_s"] / DT)
    records = []

    x_true = x0.copy()
    V_prev = lyapunov_V(x_true)

    for i in range(n_steps):
        t = i * DT

        # ── 01. Evolve true state ─────────────────────────────────────
        d = scenario_disturbance(t, scenario_name, rng)
        x_true = ekf.state_transition(x_true, DT) + d * DT

        # Clamp to physically plausible ranges
        x_true[0] = np.clip(x_true[0], -55, 55)     # θ  lean angle (°)
        x_true[1] = np.clip(x_true[1], -80, 80)     # θ̇  lean rate (°/s)
        x_true[2] = np.clip(x_true[2], -30, 30)     # δ  steer (°)
        x_true[3] = np.clip(x_true[3], -60, 60)     # δ̇  steer rate (°/s)
        x_true[4] = np.clip(x_true[4], -50, 50)     # ψ̇  yaw rate (°/s)
        x_true[5] = np.clip(x_true[5],   0, 120)    # v  speed (km/h)

        # ── 02. Add sensor noise ─────────────────────────────────────
        z = add_sensor_noise(x_true, tier=tier, rng=rng)

        # ── 03. EKF predict + update ─────────────────────────────────
        ekf.predict(DT)
        ekf.update(z)
        x_ekf = ekf.get_state()

        # ── 04. Lyapunov engine ───────────────────────────────────────
        V_now  = lyapunov_V(x_ekf)
        dvdt   = lyapunov_dVdt(V_now, V_prev, DT)
        V_prev = V_now

        # ── 05. ABS trigger injection ─────────────────────────────────
        abs_active  = False
        brake_bar   = 0.0
        dvdt_inject = dvdt

        if sc["abs_trigger"] and t > 0.08 and t < 0.6:
            # ABS activates during the swerve braking phase
            brake_bar   = float(np.clip(0.7 + rng.normal(0, 0.05), 0, 1))
            dvdt_inject = abs_injection(dvdt, K_ABS, brake_bar, x_ekf[0])
            abs_active  = True

        # ── 06. Classify + score ─────────────────────────────────────
        state_cls = classify_state(dvdt_inject)
        score     = lsi_score(dvdt_inject)

        # ── 07. Log ──────────────────────────────────────────────────
        records.append({
            "t":              round(t, 4),
            # True state
            "theta":          round(x_true[0], 4),
            "theta_dot":      round(x_true[1], 4),
            "delta":          round(x_true[2], 4),
            "delta_dot":      round(x_true[3], 4),
            "psi_dot":        round(x_true[4], 4),
            "v":              round(x_true[5], 4),
            # EKF-estimated state (this is what the ML layer sees)
            "theta_ekf":      round(x_ekf[0], 4),
            "theta_dot_ekf":  round(x_ekf[1], 4),
            "delta_ekf":      round(x_ekf[2], 4),
            "delta_dot_ekf":  round(x_ekf[3], 4),
            "psi_dot_ekf":    round(x_ekf[4], 4),
            "v_ekf":          round(x_ekf[5], 4),
            # Lyapunov signals
            "V":              round(V_now, 6),
            "dVdt":           round(dvdt, 4),
            "dVdt_injected":  round(dvdt_inject, 4),
            "lsi_score":      round(score, 3),
            "state_class":    state_cls,
            # Context
            "brake_bar":      round(brake_bar, 3),
            "abs_active":     abs_active,
            "scenario":       scenario_name,
            "tier":           tier,
        })

    return pd.DataFrame(records)


def simulate_all(tier: int = 1, seed: int = 42) -> pd.DataFrame:
    """Run all scenarios and concatenate into one dataset."""
    frames = []
    for name in SCENARIOS:
        print(f"  Simulating '{name}' (tier={tier}) ...", end=" ")
        df = simulate_scenario(name, tier=tier, seed=seed)
        frames.append(df)
        n_stable   = (df["state_class"] == "STABLE").sum()
        n_neutral  = (df["state_class"] == "NEUTRAL").sum()
        n_critical = (df["state_class"] == "CRITICAL").sum()
        print(f"{len(df)} rows | "
              f"STABLE={n_stable} NEUTRAL={n_neutral} CRITICAL={n_critical}")
    return pd.concat(frames, ignore_index=True)


# ─────────────────────────────────────────
#  SUMMARY STATS
# ─────────────────────────────────────────
def summarise(df: pd.DataFrame) -> dict:
    summary = {}
    for sc in df["scenario"].unique():
        sub = df[df["scenario"] == sc]
        counts = sub["state_class"].value_counts().to_dict()
        summary[sc] = {
            "rows":           len(sub),
            "duration_s":     round(sub["t"].max(), 2),
            "state_counts":   counts,
            "dVdt_mean":      round(sub["dVdt"].mean(), 4),
            "dVdt_max":       round(sub["dVdt"].max(), 4),
            "dVdt_min":       round(sub["dVdt"].min(), 4),
            "lsi_score_mean": round(sub["lsi_score"].mean(), 3),
            "V_mean":         round(sub["V"].mean(), 6),
            "speed_mean_kmh": round(sub["v_ekf"].mean(), 2),
            "lean_max_deg":   round(sub["theta_ekf"].abs().max(), 2),
            "yaw_max_deg_s":  round(sub["psi_dot_ekf"].abs().max(), 2),
        }
    return summary


# ─────────────────────────────────────────
#  ENTRY POINT
# ─────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 60)
    print(" LSI Physics Simulation Engine")
    print(" 100 Hz · EKF · Lyapunov · ABS Injection")
    print("=" * 60)

    all_dfs = []

    for tier in [1, 2, 3]:
        print(f"\n── Tier {tier} ──────────────────────────────────────")
        df_tier = simulate_all(tier=tier, seed=42)
        all_dfs.append(df_tier)

    full_df = pd.concat(all_dfs, ignore_index=True)

    # Save CSV
    out_csv = "/home/claude/lsi_telemetry.csv"
    full_df.to_csv(out_csv, index=False)
    print(f"\n✓ Saved full dataset → {out_csv}")
    print(f"  Total rows : {len(full_df):,}")
    print(f"  Columns    : {list(full_df.columns)}")

    # Save summary JSON
    summary_tier1 = summarise(full_df[full_df["tier"] == 1])
    out_json = "/home/claude/lsi_summary.json"
    with open(out_json, "w") as f:
        json.dump(summary_tier1, f, indent=2)
    print(f"✓ Saved Tier-1 summary → {out_json}")

    print("\n── Tier-1 Summary ───────────────────────────────────")
    for sc, s in summary_tier1.items():
        print(f"\n  {sc.upper()}")
        print(f"    Duration   : {s['duration_s']}s  ({s['rows']} samples @ 100Hz)")
        print(f"    dV/dt      : mean={s['dVdt_mean']:+.3f}  "
              f"min={s['dVdt_min']:+.3f}  max={s['dVdt_max']:+.3f}")
        print(f"    LSI score  : {s['lsi_score_mean']:.2f} / 10")
        print(f"    States     : {s['state_counts']}")
        print(f"    Max lean   : {s['lean_max_deg']}°  "
              f"Max yaw rate: {s['yaw_max_deg_s']}°/s")

    print("\n✓ Engine ready. Import simulate_scenario() or simulate_all()")
    print("  for use in the LSTM training pipeline (Phase 2).\n")
