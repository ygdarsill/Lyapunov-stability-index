export const WS_URL  = 'ws://localhost:3001/ws'
export const API_URL = 'http://localhost:3001'

export const SCENARIOS = [
  { id: 'cruise',           label: 'Steady Cruise',      color: '#1D9E75' },
  { id: 'sharp_corner',     label: 'Sharp Corner',       color: '#BA7517' },
  { id: 'emergency_swerve', label: 'Emergency Swerve',   color: '#E24B4A' },
  { id: 'fatigue',          label: 'Fatigue Pattern',    color: '#7C5CBF' },
  { id: 'gentle_brake',     label: 'Gentle Brake',       color: '#378ADD' },
]

export const STATE_COLORS = {
  STABLE:   { bg: '#E1F5EE', text: '#085041', border: '#9FE1CB' },
  NEUTRAL:  { bg: '#FAEEDA', text: '#633806', border: '#FAC775' },
  CRITICAL: { bg: '#FCEBEB', text: '#791F1F', border: '#F7C1C1' },
}

export const STATE_LABELS = {
  STABLE:   'Stable — converging',
  NEUTRAL:  'Neutral — monitoring',
  CRITICAL: 'Critical — alert!',
}

export const BUFFER_SIZE = 100   // rolling chart window
