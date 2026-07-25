import { createContext, useContext, useState } from 'react'
import api from './api.js'
import {
  buildAuthOverrideUser,
  clearAuthSession,
  getStoredUser,
  saveAuthSession,
  shouldFallbackToAuthOverride,
} from './authOverride.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser())

  async function login(username, password) {
    try {
      const { data } = await api.post('auth/login/', { username, password })
      saveAuthSession({ access: data.access, user: data.user })
      setUser(data.user)
    } catch (err) {
      if (!shouldFallbackToAuthOverride(err)) throw err
      const localUser = buildAuthOverrideUser(username)
      saveAuthSession({ user: localUser, override: true })
      setUser(localUser)
    }
  }

  function logout() {
    clearAuthSession()
    setUser(null)
  }

  const isAdmin = user?.role === 'ADMIN'
  return (
    <AuthContext.Provider value={{ user, isAdmin, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
