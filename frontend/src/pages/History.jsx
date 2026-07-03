import { useEffect } from 'react'
import { useTripHistory }  from '../hooks/useTripHistory.js'
import TripHistory         from '../components/TripHistory.jsx'
import { useNavigate }     from 'react-router-dom'

export default function History() {
  const navigate = useNavigate()
  const { trips, loading, fetchTrips, deleteTrip } = useTripHistory()
  useEffect(() => { fetchTrips() }, [fetchTrips])

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a14', color: '#eee', fontFamily: 'Inter, sans-serif', padding: '20px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <button onClick={() => navigate('/')} style={{
          background: 'transparent', border: '1px solid #2a2a4a', color: '#888',
          padding: '6px 14px', borderRadius: 8, cursor: 'pointer', fontSize: 12,
        }}>← Back</button>
        <h1 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Trip History</h1>
      </div>
      {loading ? (
        <div style={{ color: '#555', fontSize: 13 }}>Loading...</div>
      ) : (
        <TripHistory trips={trips} onDelete={deleteTrip} />
      )}
    </div>
  )
}
