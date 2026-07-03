import mongoose from 'mongoose'

const tripSchema = new mongoose.Schema({
  scenario:       { type: String, required: true },
  tier:           { type: Number, default: 1 },
  duration:       { type: Number, required: true },   // seconds
  avgLsiScore:    { type: Number, required: true },   // 0–10
  minLsiScore:    { type: Number, default: 0 },
  maxDvdt:        { type: Number, default: 0 },
  stableEvents:   { type: Number, default: 0 },
  neutralEvents:  { type: Number, default: 0 },
  criticalEvents: { type: Number, default: 0 },
  timestamp:      { type: Date,   default: Date.now },
}, { timestamps: true })

export const Trip = mongoose.model('Trip', tripSchema)
