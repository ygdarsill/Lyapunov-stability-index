import { useMemo } from 'react'
import { LineChart, Line, XAxis, YAxis, ReferenceLine, Tooltip, ResponsiveContainer } from 'recharts'
import { dvdtToColor } from '../utils/formatters.js'

export default function StabilityChart({ bufferRef }) {
  // Derive chart data from ref on each render
  const chartData = useMemo(() => {
    return (bufferRef?.current ?? []).map((d, i) => ({
      i,
      dvdt:  +((d.dvdt ?? 0).toFixed(3)),
      color: dvdtToColor(d.dvdt ?? 0),
    }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bufferRef?.current?.length])

  return (
    <div>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
        dV/dt — Stability timeline
      </div>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
          <XAxis dataKey="i" hide />
          <YAxis domain={[-3, 12]} tick={{ fontSize: 10, fill: '#666' }} />
          <ReferenceLine y={-0.5} stroke="#1D9E75" strokeDasharray="4 3" strokeWidth={1} label={{ value: 'stable', fill: '#1D9E75', fontSize: 9, position: 'right' }} />
          <ReferenceLine y={8.0}  stroke="#E24B4A" strokeDasharray="4 3" strokeWidth={1} label={{ value: 'critical', fill: '#E24B4A', fontSize: 9, position: 'right' }} />
          <Tooltip
            contentStyle={{ background: '#0f0f1e', border: '1px solid #2a2a4a', borderRadius: 6, fontSize: 11 }}
            formatter={(v) => [v.toFixed(3), 'dV/dt']}
            labelFormatter={() => ''}
          />
          <Line
            type="monotone" dataKey="dvdt"
            stroke="#378ADD" strokeWidth={1.5}
            dot={false} isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <div style={{ display: 'flex', gap: 16, marginTop: 6, fontSize: 11, color: '#666' }}>
        {[['#1D9E75','Stable (< −0.5)'],['#BA7517','Neutral'],['#E24B4A','Critical (> 8)']].map(([c,l]) => (
          <span key={l} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 10, height: 3, background: c, display: 'inline-block', borderRadius: 2 }} />
            {l}
          </span>
        ))}
      </div>
    </div>
  )
}
