import { Router } from 'express'
import { createTrip, getTrips, deleteTrip } from '../controllers/trip.controller.js'
const router = Router()
router.get('/',      getTrips)
router.post('/',     createTrip)
router.delete('/:id', deleteTrip)
export default router
