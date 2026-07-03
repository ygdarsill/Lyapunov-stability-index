import { useState, useCallback } from 'react'
import { API_URL } from '../utils/constants.js'

export function useTripHistory() {
  const [trips,   setTrips]   = useState([])
  const [loading, setLoading] = useState(false)

  const fetchTrips = useCallback(async () => {
    setLoading(true)
    try {
      const res  = await fetch(`${API_URL}/trips`)
      const json = await res.json()
      setTrips(json.trips || [])
    } catch (err) {
      console.error('Failed to fetch trips:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  const saveTrip = useCallback(async (summary) => {
    try {
      await fetch(`${API_URL}/trips`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(summary),
      })
      fetchTrips()   // refresh list
    } catch (err) {
      console.error('Failed to save trip:', err)
    }
  }, [fetchTrips])

  const deleteTrip = useCallback(async (id) => {
    try {
      await fetch(`${API_URL}/trips/${id}`, { method: 'DELETE' })
      setTrips(prev => prev.filter(t => t._id !== id))
    } catch (err) {
      console.error('Failed to delete trip:', err)
    }
  }, [])

  return { trips, loading, fetchTrips, saveTrip, deleteTrip }
}
