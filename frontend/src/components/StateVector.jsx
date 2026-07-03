import { round } from '../utils/formatters.js'

const FIELDS = [
  { key: 'theta',    label: 'θ  lean',       unit: '°' },
  { key: 'thetaDot', label: 'θ̇  lean rate',  unit: '°/s' },
  { key: 'delta',    label: 'δ  steer',       unit: '°' },
  { key: 'psiDot',   label: 'ψ̇  yaw rate',   unit: '°/s' },
  { key: 'v',        label: 'v  speed',       unit: 'km/h' },
  { key: 'V',        label: 'V(x) energy',   unit: '' },
]

export default function StateVector({ data }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>State vector x(t)</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {FIELDS.map(f => (
          <div key={f.key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, borderBottom: '1px solid #1a1a2e', paddingBottom: 5 }}>
            <span style={{ color: '#666', fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}>{f.label}</span>
            <span style={{ color: '#eee', fontWeight: 500, fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}>
              {data ? round(data[f.key], f.key === 'V' ? 4 : 2) : '—'}
              {f.unit && <span style={{ color: '#666', marginLeft: 3, fontSize: 11 }}>{f.unit}</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
