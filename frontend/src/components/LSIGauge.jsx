import { scoreToColor } from '../utils/formatters.js'
import { STATE_COLORS, STATE_LABELS } from '../utils/constants.js'

export default function LSIGauge({ score = 0, stateClass = 'NEUTRAL', tripScore = 70 }) {
  const col    = scoreToColor(score)
  const colors = STATE_COLORS[stateClass] || STATE_COLORS.NEUTRAL
  // Arc: 220° sweep. Map score 0–10 → 0–220°
  const sweep  = (score / 10) * 220
  const R = 70, cx = 90, cy = 90
  const startAngle = 160  // degrees
  function polarToCart(angle, r = R) {
    const rad = (angle * Math.PI) / 180
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
  }
  const start = polarToCart(startAngle)
  const end   = polarToCart(startAngle + sweep)
  const large = sweep > 180 ? 1 : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <svg width={180} height={140} viewBox="0 0 180 140">
        {/* Background track */}
        <path
          d={`M ${polarToCart(160).x} ${polarToCart(160).y}
              A ${R} ${R} 0 1 1 ${polarToCart(380).x} ${polarToCart(380).y}`}
          fill="none" stroke="#2a2a4a" strokeWidth={14} strokeLinecap="round"
        />
        {/* Score arc */}
        {sweep > 0 && (
          <path
            d={`M ${start.x} ${start.y} A ${R} ${R} 0 ${large} 1 ${end.x} ${end.y}`}
            fill="none" stroke={col} strokeWidth={14} strokeLinecap="round"
          />
        )}
        {/* Score text */}
        <text x={cx} y={cy - 4} textAnchor="middle" fill="#eee"
              fontSize={26} fontWeight={500} fontFamily="JetBrains Mono, monospace">
          {score.toFixed(1)}
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" fill="#888" fontSize={11}>
          LSI score
        </text>
        <text x={32} y={130} textAnchor="middle" fill="#1D9E75" fontSize={10}>stable</text>
        <text x={cx} y={140} textAnchor="middle" fill="#BA7517" fontSize={10}>neutral</text>
        <text x={148} y={130} textAnchor="middle" fill="#E24B4A" fontSize={10}>critical</text>
      </svg>

      {/* State badge */}
      <div style={{
        padding: '4px 14px', borderRadius: 20,
        background: colors.bg, color: colors.text,
        border: `1px solid ${colors.border}`,
        fontSize: 12, fontWeight: 500,
      }}>
        {STATE_LABELS[stateClass]}
      </div>

      {/* Trip score bar */}
      <div style={{ width: '100%', maxWidth: 180 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#888', marginBottom: 4 }}>
          <span>Trip score</span>
          <span style={{ color: '#eee', fontWeight: 500 }}>{tripScore} / 100</span>
        </div>
        <div style={{ height: 5, borderRadius: 3, background: '#2a2a4a' }}>
          <div style={{
            height: '100%', borderRadius: 3,
            width: `${tripScore}%`,
            background: scoreToColor(tripScore / 10),
            transition: 'width 0.4s ease',
          }} />
        </div>
      </div>
    </div>
  )
}
