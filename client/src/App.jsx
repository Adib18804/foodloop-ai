import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar       from './components/Navbar.jsx'
import Dashboard    from './pages/Dashboard.jsx'
import PostFood     from './pages/PostFood.jsx'
import TrackDelivery from './pages/TrackDelivery.jsx'
import Login from './pages/Login.jsx'
import BusinessImpact from './pages/BusinessImpact.jsx'
import { useAuth } from './context/AuthContext.jsx'

export default function App() {
  const { pathname } = useLocation()
  const { currentUser, loading } = useAuth()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Loading your Foodloop workspace…</div>
  if (!currentUser) return <Login />
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/"          element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/impact" element={<BusinessImpact />} />
          <Route path="/post"      element={<PostFood />} />
          <Route path="/track/:id" element={<TrackDelivery />} />
          <Route path="/track"     element={<TrackDelivery />} />
          <Route path="*"          element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
      <footer className="app-footer">Foodloop · Food recovery operations</footer>
    </div>
  )
}
