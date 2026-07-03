import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Dashboard from './pages/Dashboard.jsx'
import History   from './pages/History.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"        element={<Dashboard />} />
        <Route path="/history" element={<History />}   />
      </Routes>
    </BrowserRouter>
  )
}
