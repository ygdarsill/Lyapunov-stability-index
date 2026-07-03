# LSI Two-Wheeler Driving Behavior Monitor

## Project Structure

```
lsi-project/
│
├── backend/                          ← Node / Express API
│   ├── src/
│   │   ├── controllers/
│   │   │   ├── health.controller.js
│   │   │   ├── scenario.controller.js
│   │   │   └── trip.controller.js
│   │   ├── db/
│   │   │   └── index.js              ← Mongoose connection
│   │   ├── middlewares/
│   │   │   ├── cors.middleware.js
│   │   │   └── error.middleware.js
│   │   ├── models/
│   │   │   └── trip.model.js         ← Mongoose schema
│   │   ├── routes/
│   │   │   ├── health.routes.js
│   │   │   ├── scenario.routes.js
│   │   │   └── trip.routes.js
│   │   ├── utils/                    ← CORE PHYSICS LOGIC
│   │   │   ├── scorer.js             ← Lyapunov formula
│   │   │   ├── simulator.js          ← CSV loader + stream
│   │   │   └── websocket.js          ← WS server
│   │   ├── validators/
│   │   │   └── trip.validator.js
│   │   ├── app.js                    ← Express setup
│   │   └── index.js                  ← entry point
│   ├── data/
│   │   └── lsi_telemetry.csv
│   ├── .env
│   └── package.json
│
├── frontend/                         ← React + Vite
│   ├── src/
│   │   ├── components/
│   │   │   ├── MetricCard.jsx
│   │   │   ├── LSIGauge.jsx
│   │   │   ├── StabilityChart.jsx
│   │   │   ├── ScenarioSelector.jsx
│   │   │   ├── EventLog.jsx
│   │   │   ├── TripHistory.jsx
│   │   │   └── StateVector.jsx
│   │   ├── hooks/
│   │   │   ├── useWebSocket.js
│   │   │   └── useTripHistory.js
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   └── History.jsx
│   │   ├── utils/
│   │   │   ├── constants.js
│   │   │   └── formatters.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
│
├── ml/                               ← Python artefacts
│   ├── lsi_simulation_engine.py
│   ├── lsi_lstm_pipeline.py
│   └── models/
│       ├── lsi_lstm.pt
│       └── lsi_scaler.pkl
│
└── README.md
```

## Ports
| Service  | Port | Role                        |
|----------|------|-----------------------------|
| Express  | 3001 | REST API + WebSocket        |
| React    | 5173 | Dashboard (Vite dev)        |
| MongoDB  | 27017| Trip history                |

## Build order
1. scorer.js       — pure math, no deps
2. simulator.js    — imports scorer
3. websocket.js    — imports simulator
4. db/index.js     — Mongoose connect
5. trip.model.js   — schema
6. controllers/    — business logic
7. routes/         — wire controllers
8. app.js          — mount everything
9. index.js        — start server
10. Frontend hooks + components
