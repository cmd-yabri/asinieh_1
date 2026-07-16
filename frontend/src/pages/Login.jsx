import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorText } from '../api.js'
import logoInk from '../assets/logo-ink.png'
import { useAuth } from '../AuthContext.jsx'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username, password)
      navigate('/')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-brand">
        <img src={logoInk} alt="A SINIEH" />
        <p>Beauty · Dermatology · Laser</p>
      </div>
      <div className="login-panel">
        <form className="card login-card" onSubmit={submit}>
          <h1>Welcome back</h1>
          <p className="muted">Sign in to the clinic workspace</p>
          <label>
            Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {error && <div className="error">{error}</div>}
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
