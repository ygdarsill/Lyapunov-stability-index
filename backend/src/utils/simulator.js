/**
 * simulator.js
 * Loads lsi_telemetry.csv into memory once at startup.
 * Exposes getStream(scenario) which returns a cursor-based
 * iterator that replays rows indefinitely (infinite loop).
 */

import fs   from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { computeV, computeDvdt, absInjection, classify, lsiScore } from './scorer.js'

const require = createRequire(import.meta.url)
const csvParser = require('csv-parser')

// In-memory store: { cruise: [...rows], sharp_corner: [...], ... }
const DATA = {}
let   loaded = false

const CSV_PATH = path.resolve('data/lsi_telemetry.csv')

const FEATURES = [
  'theta_ekf', 'theta_dot_ekf',
  'delta_ekf', 'delta_dot_ekf',
  'psi_dot_ekf', 'v_ekf',
  'V', 'dVdt', 'dVdt_injected'
]

/**
 * Load CSV into DATA grouped by scenario.
 * Call once at server startup and await it.
 */
export function loadData() {
  return new Promise((resolve, reject) => {
    if (loaded) return resolve(DATA)

    fs.createReadStream(CSV_PATH)
      .pipe(csvParser())
      .on('data', (row) => {
        const sc = row.scenario
        if (!DATA[sc]) DATA[sc] = []

        // Parse all numeric fields from strings
        DATA[sc].push({
          t:           parseFloat(row.t),
          theta:       parseFloat(row.theta_ekf),
          thetaDot:    parseFloat(row.theta_dot_ekf),
          delta:       parseFloat(row.delta_ekf),
          deltaDot:    parseFloat(row.delta_dot_ekf),
          psiDot:      parseFloat(row.psi_dot_ekf),
          v:           parseFloat(row.v_ekf),
          V:           parseFloat(row.V),
          dvdt:        parseFloat(row.dVdt),
          dvdtInjected:parseFloat(row.dVdt_injected),
          absActive:   row.abs_active === 'True',
          brakeBar:    parseFloat(row.brake_bar) || 0,
          scenario:    row.scenario,
          tier:        parseInt(row.tier),
        })
      })
      .on('end', () => {
        loaded = true
        const total = Object.values(DATA).reduce((s, a) => s + a.length, 0)
        console.log(`✓ CSV loaded — ${total} rows across ${Object.keys(DATA).length} scenarios`)
        resolve(DATA)
      })
      .on('error', reject)
  })
}

export function getScenarios() {
  return Object.keys(DATA)
}

export function getScenarioData(scenario) {
  return DATA[scenario] || []
}

/**
 * getStream(scenario)
 * Returns an object with a next() method.
 * Each call to next() returns the next scored telemetry row.
 * Wraps around to the start when exhausted (infinite stream).
 */
export function getStream(scenario) {
  const rows = DATA[scenario] || DATA['cruise']
  let   idx  = 0
  let   vPrev = rows[0]?.V ?? 0

  // Initialize rolling window with the first row repeated 200 times
  const history = []
  const initialRow = rows[0] || { theta: 0, thetaDot: 0, delta: 0, deltaDot: 0, psiDot: 0, v: 0, V: 0, absActive: false, brakeBar: 0 }
  const initialDvdt = 0
  const initialDvdtInj = initialRow.absActive
    ? absInjection(initialDvdt, initialRow.brakeBar, initialRow.theta)
    : initialDvdt
  const initialFeats = [
    initialRow.theta,
    initialRow.thetaDot,
    initialRow.delta,
    initialRow.deltaDot,
    initialRow.psiDot,
    initialRow.v,
    initialRow.V,
    initialDvdt,
    initialDvdtInj
  ]
  for (let i = 0; i < 200; i++) {
    history.push([...initialFeats])
  }

  return {
    next() {
      const row  = rows[idx]
      const vNow = row.V

      // Recompute dV/dt live (rather than using CSV pre-computed value)
      // so the stream reflects real-time calculation behaviour
      const dvdt = computeDvdt(vNow, vPrev, 0.01)
      const dvdtInj = row.absActive
        ? absInjection(dvdt, row.brakeBar, row.theta)
        : dvdt

      const stateClass = classify(dvdtInj)
      const score      = lsiScore(dvdtInj)

      vPrev = vNow
      idx   = (idx + 1) % rows.length   // wrap around

      // Update rolling window history
      const feat = [
        row.theta,
        row.thetaDot,
        row.delta,
        row.deltaDot,
        row.psiDot,
        row.v,
        vNow,
        dvdt,
        dvdtInj
      ]
      history.push(feat)
      if (history.length > 200) {
        history.shift()
      }

      return {
        t:            +(row.t).toFixed(3),
        theta:        +(row.theta).toFixed(3),
        thetaDot:     +(row.thetaDot).toFixed(3),
        delta:        +(row.delta).toFixed(3),
        deltaDot:     +(row.deltaDot).toFixed(3),
        psiDot:       +(row.psiDot).toFixed(3),
        v:            +(row.v).toFixed(2),
        V:            +(vNow).toFixed(6),
        dvdt:         +(dvdt).toFixed(4),
        dvdtInjected: +(dvdtInj).toFixed(4),
        stateClass,
        lsiScore:     score,
        absActive:    row.absActive,
        scenario:     row.scenario,
        tier:         row.tier,
      }
    },

    getHistory() {
      return history
    },

    reset() {
      idx = 0
      vPrev = rows[0]?.V ?? 0
      history.length = 0
      for (let i = 0; i < 200; i++) {
        history.push([...initialFeats])
      }
    },
  }
}
