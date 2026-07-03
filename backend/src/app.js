import express        from 'express'
import { corsMiddleware }  from './middlewares/cors.middleware.js'
import { errorMiddleware } from './middlewares/error.middleware.js'
import healthRoutes   from './routes/health.routes.js'
import scenarioRoutes from './routes/scenario.routes.js'
import tripRoutes     from './routes/trip.routes.js'

const app = express()

// Middleware
app.use(corsMiddleware)
app.use(express.json())

// Routes
app.use('/health',    healthRoutes)
app.use('/scenarios', scenarioRoutes)
app.use('/trips',     tripRoutes)

// Error handler — must be last
app.use(errorMiddleware)

export default app
