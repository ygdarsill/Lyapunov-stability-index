export function errorMiddleware(err, req, res, next) {
  const status  = err.status || 500
  const message = err.message || 'Internal server error'
  console.error(`[${req.method}] ${req.url} → ${status}: ${message}`)
  res.status(status).json({ error: message })
}
