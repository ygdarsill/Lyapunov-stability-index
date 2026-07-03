export const round  = (n, d = 2)  => Number((n ?? 0).toFixed(d))
export const clamp  = (n, lo, hi) => Math.min(hi, Math.max(lo, n))

export function scoreToColor(score) {
  if (score >= 7) return '#1D9E75'
  if (score >= 3) return '#BA7517'
  return '#E24B4A'
}

export function dvdtToColor(dvdt) {
  if (dvdt < -0.5) return '#1D9E75'
  if (dvdt > 8.0)  return '#E24B4A'
  return '#BA7517'
}

export function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
