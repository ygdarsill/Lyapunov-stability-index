import { getScenarios, getScenarioData } from '../utils/simulator.js'

export function listScenarios(req, res) {
  res.json({ scenarios: getScenarios() })
}

export function getHistory(req, res) {
  const { scenario } = req.params
  const data = getScenarioData(scenario)
  if (!data.length) return res.status(404).json({ error: `Scenario '${scenario}' not found` })
  // Return every 5th row to keep payload small
  res.json({ scenario, rows: data.filter((_, i) => i % 5 === 0) })
}
