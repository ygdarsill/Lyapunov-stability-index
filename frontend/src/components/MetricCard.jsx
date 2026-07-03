export default function MetricCard({ label, value, unit, icon, highlight }) {
  return (
    <div style={{
      background: 'var(--card-bg, #1a1a2e)',
      border: `1px solid ${highlight || '#2a2a4a'}`,
      borderRadius: 10,
      padding: '12px 16px',
    }}>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
        {icon && <span>{icon}</span>}
        {label}
      </div>
      <div style={{ fontSize: 24, fontWeight: 500, color: '#eee', fontFamily: 'JetBrains Mono, monospace' }}>
        {value ?? '—'}
        {unit && <span style={{ fontSize: 13, color: '#888', marginLeft: 3 }}>{unit}</span>}
      </div>
    </div>
  )
}
