import { scoreToColor } from '../utils/formatters.js'
import { formatDuration } from '../utils/formatters.js'

export default function TripHistory({ trips, onDelete }) {
  if (!trips.length) return (
    <div style={{ color: '#555', fontSize: 13, padding: '10px 0' }}>No trips saved yet.</div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {trips.map(t => (
        <div key={t._id} style={{
          padding: '10px 14px', borderRadius: 8,
          background: '#0f0f1e', border: '1px solid #2a2a4a',
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            background: `${scoreToColor(t.avgLsiScore)}22`,
            border: `2px solid ${scoreToColor(t.avgLsiScore)}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 12, fontWeight: 600, color: scoreToColor(t.avgLsiScore),
            fontFamily: 'JetBrains Mono, monospace',
          }}>
            {t.avgLsiScore?.toFixed(1)}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, color: '#ccc', fontWeight: 500, textTransform: 'capitalize' }}>
              {t.scenario?.replace(/_/g, ' ')}
            </div>
            <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>
              {formatDuration(t.duration)} · {t.criticalEvents} critical · {new Date(t.timestamp).toLocaleTimeString()}
            </div>
          </div>
          <button onClick={() => onDelete(t._id)} style={{
            background: 'transparent', border: 'none', color: '#444',
            cursor: 'pointer', fontSize: 16, padding: '2px 6px',
          }}>×</button>
        </div>
      ))}
    </div>
  )
}
