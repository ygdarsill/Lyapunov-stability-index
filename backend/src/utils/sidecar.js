import { spawn } from 'child_process'
import path from 'path'

let sidecarProcess = null

export function startMLSidecar() {
  const pythonPath = path.resolve('../ml/venv/Scripts/python.exe')
  const scriptPath = path.resolve('../ml/predict_sidecar.py')
  const cwd = path.resolve('../ml')

  console.log(`[ML Sidecar] Starting: "${pythonPath}" "${scriptPath}"`)

  sidecarProcess = spawn(pythonPath, [scriptPath], {
    cwd,
    stdio: 'inherit', // Streams output directly to node console
  })

  sidecarProcess.on('error', (err) => {
    console.error('[ML Sidecar] Failed to start process:', err.message)
  })

  sidecarProcess.on('exit', (code, signal) => {
    console.log(`[ML Sidecar] Process exited with code ${code} and signal ${signal}`)
    sidecarProcess = null
  })

  // Ensure sidecar dies if Node dies
  const cleanup = () => {
    if (sidecarProcess) {
      console.log('[ML Sidecar] Killing sidecar process...')
      sidecarProcess.kill()
      sidecarProcess = null
    }
  }

  process.on('exit', cleanup)
  process.on('SIGINT', () => {
    cleanup()
    process.exit()
  })
  process.on('SIGTERM', () => {
    cleanup()
    process.exit()
  })
}

export function stopMLSidecar() {
  if (sidecarProcess) {
    sidecarProcess.kill()
    sidecarProcess = null
  }
}
