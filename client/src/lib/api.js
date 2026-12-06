import axios from 'axios'

// Vite dev-server proxies /api → http://localhost:4000
// In production set VITE_API_BASE in .env
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE ?? '',
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
})

api.interceptors.request.use(config => {
  const token = localStorage.getItem('foodloop-session-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export default api
