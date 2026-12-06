import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Leaf, LayoutDashboard, LogOut, Plus, BarChart3 } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

const roleNames = { donor: 'Food donor', ngo: 'NGO partner', rider: 'Delivery rider', admin: 'Administrator' }

export default function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { currentUser, logout } = useAuth()
  const donor = currentUser.role === 'donor'

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link to="/dashboard" className="brand" aria-label="Foodloop home">
          <span className="brand-mark"><Leaf size={18} strokeWidth={2.2} /></span>
          <span>foodloop</span>
        </Link>

        <nav className="primary-nav" aria-label="Main navigation">
          <Link to="/dashboard" className={pathname.startsWith('/dashboard') || pathname.startsWith('/track') ? 'nav-link active' : 'nav-link'}>
            <LayoutDashboard size={16} /> Overview
          </Link>
          <Link to="/impact" className={pathname.startsWith('/impact') ? 'nav-link active' : 'nav-link'}><BarChart3 size={16} /> Business & impact</Link>
          {donor && <Link to="/post" className={pathname === '/post' ? 'nav-link active' : 'nav-link'}><Plus size={16} /> New donation</Link>}
        </nav>

        <div className="account-area">
          <div className="account-details">
            <span className="account-name">{currentUser.name}</span>
            <span className="account-role">{roleNames[currentUser.role] || currentUser.role}</span>
          </div>
          <button className="signout-button" onClick={async () => { await logout(); navigate('/dashboard') }}><LogOut size={14} className="mr-1.5 inline" />Sign out</button>
        </div>
      </div>
    </header>
  )
}
