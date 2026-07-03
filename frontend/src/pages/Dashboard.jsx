import { useState, useRef, useEffect, useCallback } from 'react'
import { useWebSocket }    from '../hooks/useWebSocket.js'
import { useTripHistory }  from '../hooks/useTripHistory.js'
import MetricCard          from '../components/MetricCard.jsx'
import LSIGauge            from '../components/LSIGauge.jsx'
import StabilityChart      from '../components/StabilityChart.jsx'
import ScenarioSelector    from '../components/ScenarioSelector.jsx'
import StateVector         from '../components/StateVector.jsx'
import EventLog            from '../components/EventLog.jsx'
import { round }           from '../utils/formatters.js'

const GRID = {
  display: 'grid',
  gap: 12,
}

export default function Dashboard() {
  const [scenario, setScenario] = useState('cruise')
  const { data, status, bufferRef, changeScenario } = useWebSocket(scenario)
  const { saveTrip } = useTripHistory()

  const [events,    setEvents]    = useState([])
  const [tripScore, setTripScore] = useState(70)
  const lastStateRef = useRef(null)
  const startTime    = useRef(Date.now())

  // Build event log from state changes
  useEffect(() => {
    if (!data) return
    if (data.stateClass !== lastStateRef.current) {
      lastStateRef.current = data.stateClass
      const msgs = {
        STABLE:   `Stable cruise — dV/dt ${round(data.dvdt, 2)}`,
        NEUTRAL:  `Lean ${round(data.theta, 1)}° — neutral zone`,
        CRITICAL: `⚠ Critical! dV/dt = ${round(data.dvdtInjected, 1)}`,
      }
      const now = new Date()
      const time = `${now.getMinutes()}:${now.getSeconds().toString().padStart(2, '0')}`
      setEvents(prev => [...prev.slice(-19), { stateClass: data.stateClass, message: msgs[data.stateClass], time }])
    }

    // Rolling trip score
    const buf = bufferRef.current
    if (buf.length > 0) {
      const avg = buf.reduce((s, d) => s + d.lsiScore, 0) / buf.length
      setTripScore(Math.round(avg * 10))
    }
  }, [data, bufferRef])

  const handleScenario = (sc) => {
    setScenario(sc)
    changeScenario(sc)
    setEvents([])
    startTime.current = Date.now()
  }

  const handleEndTrip = useCallback(() => {
    const buf = bufferRef.current
    if (!buf.length) return
    const avg  = buf.reduce((s, d) => s + d.lsiScore, 0) / buf.length
    const crit = buf.filter(d => d.stateClass === 'CRITICAL').length
    const neut = buf.filter(d => d.stateClass === 'NEUTRAL').length
    const stab = buf.filter(d => d.stateClass === 'STABLE').length
    saveTrip({
      scenario,
      duration:       (Date.now() - startTime.current) / 1000,
      avgLsiScore:    +avg.toFixed(2),
      minLsiScore:    +Math.min(...buf.map(d => d.lsiScore)).toFixed(2),
      maxDvdt:        +Math.max(...buf.map(d => d.dvdt)).toFixed(2),
      criticalEvents: crit,
      neutralEvents:  neut,
      stableEvents:   stab,
      tier:           1,
    })
  }, [bufferRef, scenario, saveTrip])

  const s = 12  // section padding shorthand

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a14', color: '#eee', fontFamily: 'Inter, sans-serif', padding: '20px 24px' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>LSI Driving Behavior Monitor</h1>
          <p style={{ fontSize: 12, color: '#555', margin: '3px 0 0' }}>
            <span style={{ color: status === 'open' ? '#1D9E75' : '#E24B4A', marginRight: 6 }}>●</span>
            {status === 'open' ? 'Live · 10 Hz · EKF active' : `Connection ${status}`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {['Tier 1','Tier 2','Tier 3'].map((t, i) => (
            <button key={t} style={{
              padding: '4px 12px', borderRadius: 20, fontSize: 11, cursor: 'pointer',
              border: i === 0 ? '1px solid #378ADD' : '1px solid #2a2a4a',
              background: i === 0 ? '#378ADD22' : 'transparent',
              color: i === 0 ? '#378ADD' : '#666',
            }}>{t}</button>
          ))}
          <button onClick={handleEndTrip} style={{
            padding: '6px 14px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
            background: '#1D9E7522', border: '1px solid #1D9E75', color: '#1D9E75',
          }}>End Trip</button>
        </div>
      </div>

      {/* Top metrics */}
      <div style={{ ...GRID, gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 12 }}>
        <MetricCard label="Speed"      value={round(data?.v, 1)}        unit="km/h" />
        <MetricCard label="Lean angle" value={round(data?.theta, 1)}    unit="°" />
        <MetricCard label="Yaw rate"   value={round(data?.psiDot, 1)}   unit="°/s" />
        <MetricCard label="dV/dt"      value={round(data?.dvdt, 3)}     unit="/s"
          highlight={data?.stateClass === 'CRITICAL' ? '#E24B4A44' : undefined} />
      </div>

      {/* Main grid */}
      <div style={{ ...GRID, gridTemplateColumns: '220px 1fr', marginBottom: 12 }}>
        {/* Gauge panel */}
        <div style={{ background: '#0f0f1e', border: '1px solid #1a1a2e', borderRadius: 12, padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <LSIGauge
            score={data?.lsiScore ?? 5}
            stateClass={data?.stateClass ?? 'NEUTRAL'}
            tripScore={tripScore}
          />
        </div>

        {/* Chart panel */}
        <div style={{ background: '#0f0f1e', border: '1px solid #1a1a2e', borderRadius: 12, padding: 16 }}>
          <StabilityChart bufferRef={bufferRef} />
        </div>
      </div>

      {/* Bottom grid */}
      <div style={{ ...GRID, gridTemplateColumns: '1fr 1fr 1fr' }}>
        <div style={{ background: '#0f0f1e', border: '1px solid #1a1a2e', borderRadius: 12, padding: 16 }}>
          <ScenarioSelector active={scenario} onSelect={handleScenario} />
        </div>
        <div style={{ background: '#0f0f1e', border: '1px solid #1a1a2e', borderRadius: 12, padding: 16 }}>
          <EventLog events={events} />
        </div>
        <div style={{ background: '#0f0f1e', border: '1px solid #1a1a2e', borderRadius: 12, padding: 16 }}>
          <StateVector data={data} />
        </div>
      </div>
    </div>
  )
}
