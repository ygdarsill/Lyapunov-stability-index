import 'dotenv/config'
import http from 'http'
import app            from './app.js'
import { connectDB }  from './db/index.js'
import { loadData }   from './utils/simulator.js'
import { attachWebSocket } from './utils/websocket.js'
import { startMLSidecar }  from './utils/sidecar.js'

const PORT = process.env.PORT || 3001

async function bootstrap() {
  try {
    // 0. Start Python ML Sidecar
    startMLSidecar()

    // 1. Connect MongoDB
    await connectDB()

    // 2. Load CSV into memory (must be ready before WS connects)
    await loadData()

    // 3. Create HTTP server from Express app
    const httpServer = http.createServer(app)

    // 4. Attach WebSocket to same HTTP server (same port as REST)
    attachWebSocket(httpServer)

    // 5. Start listening
    httpServer.listen(PORT, () => {
      console.log(`\n🚀 LSI Backend running`)
      console.log(`   REST  → http://localhost:${PORT}/health`)
      console.log(`   WS    → ws://localhost:${PORT}/ws/<scenario>`)
      console.log(`   Scenarios: cruise | sharp_corner | emergency_swerve | fatigue | gentle_brake\n`)
    })
  } catch (err) {
    console.error('Bootstrap failed:', err)
    process.exit(1)
  }
}

bootstrap()
