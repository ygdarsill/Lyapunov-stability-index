import { useEffect, useRef } from 'react'
import { STATE_COLORS } from '../utils/constants.js'

export default function EventLog({ events }) {
  const bottomRef = useRef(null)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [events.length])

  return (
    <div>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>Event log</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 180, overflowY: 'auto' }}>
        {events.map((ev, i) => {
          const c = STATE_COLORS[ev.stateClass] || STATE_COLORS.NEUTRAL
          return (
            <div key={i} style={{
              fontSize: 12, padding: '5px 10px', borderRadius: 6,
              background: c.bg, border: `1px solid ${c.border}`,
              color: c.text, display: 'flex', justifyContent: 'space-between',
            }}>
              <span>{ev.message}</span>
              <span style={{ opacity: .7, fontSize: 11 }}>{ev.time}</span>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
