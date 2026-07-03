import { Trip } from '../models/trip.model.js'
import { validateTrip } from '../validators/trip.validator.js'

export async function createTrip(req, res, next) {
  try {
    validateTrip(req.body)
    const trip = await new Trip(req.body).save()
    res.status(201).json(trip)
  } catch (err) { next(err) }
}

export async function getTrips(req, res, next) {
  try {
    const trips = await Trip.find()
      .sort({ timestamp: -1 })
      .limit(20)
    res.json({ trips })
  } catch (err) { next(err) }
}

export async function deleteTrip(req, res, next) {
  try {
    await Trip.findByIdAndDelete(req.params.id)
    res.json({ message: 'Deleted' })
  } catch (err) { next(err) }
}
