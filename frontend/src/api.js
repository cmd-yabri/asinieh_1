import axios from 'axios'
import { ACCESS_STORAGE_KEY, clearAuthSession, isAuthOverrideActive } from './authOverride.js'

// Same-origin in production (Django serves the SPA); the Vite dev server
// proxies /api to Django. Override with VITE_API_BASE if needed.
const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE || '/api' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(ACCESS_STORAGE_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !isAuthOverrideActive() && !err.config?.url?.includes('auth/login')) {
      clearAuthSession()
      window.location.href = '/login'
    }
    return Promise.reject(err)
  },
)

export function errorText(err) {
  const data = err.response?.data
  if (!data) return 'Network error — is the server running?'
  if (typeof data === 'string') return data
  if (data.detail) return data.detail
  return Object.entries(data)
    .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(' ') : JSON.stringify(msgs)}`)
    .join(' | ')
}

export default api
