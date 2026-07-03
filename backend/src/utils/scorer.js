/**
 * scorer.js
 * Pure Lyapunov Stability Index math — no external dependencies.
 * Implements the exact formulas from the LSI PDF.
 *
 * Weights (from PDF):
 *   w1=2.5 (lean angle)   — high contribution
 *   w5=3.1 (yaw rate)     — highest crash correlation
 */

const DEG2RAD = Math.PI / 180

const W = { w1: 2.5, w2: 1.2, w3: 1.0, w4: 0.8, w5: 3.1, w6: 0.6 }
const V_STAR  = 40   // equilibrium speed km/h
const K_ABS   = 2.4  // ABS injection gain

// Stability thresholds (PDF reliability logic)
const STABLE_THRESH   = -0.5
const CRITICAL_THRESH =  8.0

/**
 * V(x) = w1·θ² + w2·θ̇² + w3·δ² + w4·δ̇² + w5·ψ̇² + w6·(v−v*)²
 * All angles converted to radians; speed deviation normalised.
 */
export function computeV({ theta, thetaDot, delta, deltaDot, psiDot, v }) {
  return (
    W.w1 * (theta    * DEG2RAD) ** 2 +
    W.w2 * (thetaDot * DEG2RAD) ** 2 +
    W.w3 * (delta    * DEG2RAD) ** 2 +
    W.w4 * (deltaDot * DEG2RAD) ** 2 +
    W.w5 * (psiDot   * DEG2RAD) ** 2 +
    W.w6 * ((v - V_STAR) / V_STAR)   ** 2
  )
}

/**
 * dV/dt ≈ (V_now − V_prev) / dt
 */
export function computeDvdt(vNow, vPrev, dt = 0.01) {
  return (vNow - vPrev) / dt
}

/**
 * ABS injection formula (PDF):
 * dV/dt_injected = dV/dt_measured + k·brake_bar·(1 + |θ|/30°)
 */
export function absInjection(dvdt, brakeBar, thetaDeg) {
  return dvdt + K_ABS * brakeBar * (1 + Math.abs(thetaDeg) / 30)
}

/**
 * Classify dV/dt into STABLE / NEUTRAL / CRITICAL
 * PDF reliability logic thresholds
 */
export function classify(dvdt) {
  if (dvdt < STABLE_THRESH)   return 'STABLE'
  if (dvdt > CRITICAL_THRESH) return 'CRITICAL'
  return 'NEUTRAL'
}

/**
 * Map dV/dt → 0–10 LSI score (10 = perfectly stable)
 * STABLE zone  → 7–10
 * NEUTRAL zone → 3–7
 * CRITICAL zone → 0–3
 */
export function lsiScore(dvdt) {
  if (dvdt < STABLE_THRESH) {
    return Math.min(10, Math.max(7, 10 + dvdt * 1.0))
  }
  if (dvdt > CRITICAL_THRESH) {
    return Math.min(3, Math.max(0, 3 - (dvdt - CRITICAL_THRESH) * 0.2))
  }
  const norm = (dvdt - STABLE_THRESH) / (CRITICAL_THRESH - STABLE_THRESH)
  return +(7 - 4 * norm).toFixed(3)
}

export const THRESHOLDS = { STABLE: STABLE_THRESH, CRITICAL: CRITICAL_THRESH }
