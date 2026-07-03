import { SCENARIOS } from '../utils/constants.js'

export default function ScenarioSelector({ active, onSelect }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>Scenario</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {SCENARIOS.map(sc => (
          <button
            key={sc.id}
            onClick={() => onSelect(sc.id)}
            style={{
              padding: '8px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
              textAlign: 'left', fontFamily: 'Inter, sans-serif',
              border:     active === sc.id ? `1px solid ${sc.color}` : '1px solid #2a2a4a',
              background: active === sc.id ? `${sc.color}22` : 'transparent',
              color:      active === sc.id ? sc.color : '#aaa',
              transition: 'all .15s',
            }}
          >
            {sc.label}
          </button>
        ))}
      </div>
    </div>
  )
}
