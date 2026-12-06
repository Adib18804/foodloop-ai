import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import api from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localStorage.getItem('foodloop-session-token')) { setLoading(false); return }
    api.get('/api/auth/session')
      .then(({ data }) => setCurrentUser(data.user))
      .catch(() => localStorage.removeItem('foodloop-session-token'))
      .finally(() => setLoading(false))
  }, [])

  async function login(email, password) {
    const { data } = await api.post('/api/auth/login', { email, password })
    localStorage.setItem('foodloop-session-token', data.token)
    setCurrentUser(data.user)
    return data.user
  }

  async function logout() {
    try { await api.post('/api/auth/logout') } catch { /* Clear the local session even if the API is offline. */ } finally {
      localStorage.removeItem('foodloop-session-token')
      setCurrentUser(null)
    }
  }

  const value = useMemo(() => ({ currentUser, loading, login, logout }), [currentUser, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
