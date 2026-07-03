/**
 * websocket.js
 * Attaches a WebSocket server to the existing HTTP server.
 * Each client connection gets its own independent stream instance.
 *
 * URL pattern: ws://localhost:3001/ws/<scenario>
 * e.g.         ws://localhost:3001/ws/cruise
 */

import { WebSocketServer } from 'ws'
import { getStream, getScenarios } from './simulator.js'

export function attachWebSocket(httpServer) {
  const wss = new WebSocketServer({ noServer: true })

  // Accept connections on /ws/<scenario>
  httpServer.on('upgrade', (req, socket, head) => {
    const match = req.url?.match(/^\/ws\/(.+)$/)
    if (!match) {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req)
    })
  })

  wss.on('connection', (ws, req) => {
    // Parse scenario from URL: /ws/cruise → "cruise"
    const parts    = req.url?.split('/') ?? []
    const scenario = parts[parts.length - 1] || 'cruise'
    const available = getScenarios()
    const safeScenario = available.includes(scenario) ? scenario : available[0]

    console.log(`WS connected → scenario: ${safeScenario}`)

    let currentStream = getStream(safeScenario)
    let intervalId = null

    async function sendNextFrame() {
      if (ws.readyState !== ws.OPEN) return

      try {
        const row = currentStream.next()
        const window200 = currentStream.getHistory()

        try {
          const resp = await fetch('http://127.0.0.1:8000/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: window200 }),
            signal: AbortSignal.timeout(500) // 500ms timeout to allow sidecar warm-up
          })

          if (resp.ok) {
            const { stateClass, confidence, probabilities } = await resp.json()
            row.stateClass = stateClass
            row.confidence = confidence
            row.source = 'LSTM'

            if (probabilities && probabilities.length === 3) {
              // Map class probabilities to continuous 0-10 LSI score:
              // STABLE (index 0) gets 10, NEUTRAL (index 1) gets 5, CRITICAL (index 2) gets 0
              const mlScore = probabilities[0] * 10.0 + probabilities[1] * 5.0 + probabilities[2] * 0.0
              row.lsiScore = +mlScore.toFixed(3)
            }
          } else {
            row.source = 'Physics Engine'
          }
        } catch (err) {
          console.error('[ML Sidecar Fetch Error]:', err.message || err)
          row.source = 'Physics Engine'
        }

        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify(row))
        }
      } catch (err) {
        console.error('WS send error:', err.message)
        clearInterval(intervalId)
      }
    }

    function startStream() {
      intervalId = setInterval(sendNextFrame, 100)
    }

    startStream()

    // Client can send { type: 'change_scenario', scenario: 'swerve' }
    ws.on('message', (msg) => {
      try {
        const data = JSON.parse(msg.toString())
        if (data.type === 'change_scenario') {
          clearInterval(intervalId)
          const newScenario = available.includes(data.scenario)
            ? data.scenario
            : safeScenario
          currentStream = getStream(newScenario)
          startStream()
        }
      } catch (_) {}
    })

    ws.on('close', () => {
      console.log(`WS disconnected → ${safeScenario}`)
      clearInterval(intervalId)
    })

    ws.on('error', (err) => {
      console.error('WS error:', err.message)
      clearInterval(intervalId)
    })
  })

  console.log('✓ WebSocket server attached')
  return wss
}
