import WebSocket from 'ws'

const ws = new WebSocket('ws://localhost:3001/ws/cruise')

let msgCount = 0

ws.on('open', () => {
  console.log('WS Open Success! Waiting for messages...')
})

ws.on('message', (data) => {
  msgCount++
  console.log(`Frame ${msgCount}:`, JSON.parse(data.toString()))
  if (msgCount >= 3) {
    ws.close()
  }
})

ws.on('error', (err) => {
  console.error('WS Error:', err.message)
})

ws.on('close', (code, reason) => {
  console.log(`WS Close: code=${code}`)
})
