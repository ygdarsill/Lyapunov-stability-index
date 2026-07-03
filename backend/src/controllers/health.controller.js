import { getScenarios } from '../utils/simulator.js'

export function getHealth(req, res) {
  res.json({
    status:    'ok',
    scenarios: getScenarios(),
    uptime:    process.uptime().toFixed(1) + 's',
    timestamp: new Date().toISOString(),
  })
}
