import { useEffect, useRef, useState, useCallback } from 'react'
import { WS_URL, BUFFER_SIZE } from '../utils/constants.js'

/**
 * useWebSocket(initialScenario)
 * Connects to ws://localhost:3001/ws/<scenario>
 * Returns: { data, status, buffer, changeScenario }
 *
 * Key decisions:
 *  - wsRef holds the socket (not state) — avoids re-render loop
 *  - bufferRef holds rolling 100-point array (not state) — avoids 10 renders/sec
 *  - only `data` and `status` are state — they drive UI updates
 */
export function useWebSocket(initialScenario = 'cruise') {
  const wsRef       = useRef(null)
  const bufferRef   = useRef([])
  const scenarioRef = useRef(initialScenario)

  const [data,   setData]   = useState(null)
  const [status, setStatus] = useState('connecting')

  const connect = useCallback((scenario) => {
    // Close existing connection cleanly
    if (wsRef.current) {
      wsRef.current.onclose = null   // prevent reconnect on intentional close
      wsRef.current.close()
    }

    scenarioRef.current = scenario
    bufferRef.current   = []
    setStatus('connecting')

    const ws = new WebSocket(`${WS_URL}/${scenario}`)
    wsRef.current = ws

    ws.onopen = () => {
      setStatus('open')
      console.log(`WS open → ${scenario}`)
    }

    ws.onmessage = (event) => {
      const parsed = JSON.parse(event.data)
      setData(parsed)

      // Rolling buffer — useRef so no extra renders
      bufferRef.current.push(parsed)
      if (bufferRef.current.length > BUFFER_SIZE) {
        bufferRef.current.shift()
      }
    }

    ws.onclose = () => {
      setStatus('closed')
      console.log(`WS closed → ${scenario}`)
    }

    ws.onerror = (err) => {
      setStatus('error')
      console.error('WS error', err)
    }
  }, [])

  useEffect(() => {
    connect(initialScenario)
    return () => {
      if (wsRef.current) wsRef.current.close()
    }
  }, [connect, initialScenario])

  const changeScenario = useCallback((newScenario) => {
    connect(newScenario)
  }, [connect])

  return { data, status, bufferRef, changeScenario }
}
