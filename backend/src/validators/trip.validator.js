export function validateTrip(body) {
  const required = ['scenario', 'duration', 'avgLsiScore']
  const missing  = required.filter(k => body[k] === undefined)
  if (missing.length) throw Object.assign(new Error(`Missing fields: ${missing.join(', ')}`), { status: 400 })
  if (body.avgLsiScore < 0 || body.avgLsiScore > 10) throw Object.assign(new Error('avgLsiScore must be 0–10'), { status: 400 })
  if (body.duration <= 0) throw Object.assign(new Error('duration must be positive'), { status: 400 })
}
