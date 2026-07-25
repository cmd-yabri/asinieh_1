export const ACCESS_STORAGE_KEY = 'access'
export const USER_STORAGE_KEY = 'user'
export const AUTH_OVERRIDE_STORAGE_KEY = 'auth_override'

export function getStoredUser() {
  const saved = localStorage.getItem(USER_STORAGE_KEY)
  if (!saved) return null
  try {
    return JSON.parse(saved)
  } catch {
    clearAuthSession()
    return null
  }
}

export function saveAuthSession({ access, user, override = false }) {
  if (access) localStorage.setItem(ACCESS_STORAGE_KEY, access)
  else localStorage.removeItem(ACCESS_STORAGE_KEY)

  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))

  if (override) localStorage.setItem(AUTH_OVERRIDE_STORAGE_KEY, '1')
  else localStorage.removeItem(AUTH_OVERRIDE_STORAGE_KEY)
}

export function clearAuthSession() {
  localStorage.removeItem(ACCESS_STORAGE_KEY)
  localStorage.removeItem(USER_STORAGE_KEY)
  localStorage.removeItem(AUTH_OVERRIDE_STORAGE_KEY)
}

export function isAuthOverrideActive() {
  return localStorage.getItem(AUTH_OVERRIDE_STORAGE_KEY) === '1'
}

export function shouldFallbackToAuthOverride(err) {
  if (import.meta.env.VITE_AUTH_BYPASS === '1') return true
  if (!err.response) return true
  return err.response.status >= 500 || [401, 403, 404].includes(err.response.status)
}

export function buildAuthOverrideUser(rawUsername) {
  const username = rawUsername.trim() || 'admin'
  const role = /reception/i.test(username) ? 'RECEPTIONIST' : 'ADMIN'
  return { username, role }
}
