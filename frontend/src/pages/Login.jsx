import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LockKeyhole, MessageCircleHeart, ShieldCheck, Sparkles } from 'lucide-react'
import { errorText } from '../api.js'
import logoInk from '../assets/logo-ink.png'
import { useAuth } from '../AuthContext.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent } from '@/components/ui/card.jsx'
import { Input } from '@/components/ui/input.jsx'

function FeatureCard({ icon: Icon, title, description }) {
  return (
    <div className="rounded-[1.75rem] border border-white/15 bg-white/10 p-5 text-white/88 backdrop-blur-sm">
      <div className="mb-4 inline-flex rounded-2xl bg-white/12 p-3">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-serif text-2xl">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-white/70">{description}</p>
    </div>
  )
}

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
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
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(212,237,230,0.95),transparent_24%),linear-gradient(135deg,#18352d,#244d42_55%,#305e53)] p-4 text-white sm:p-6 lg:p-8">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-[1500px] overflow-hidden rounded-[2.5rem] border border-white/12 bg-white/6 shadow-2xl backdrop-blur-md lg:grid-cols-[1.1fr,0.9fr]">
        <div className="relative hidden overflow-hidden p-10 lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.16),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(212,237,230,0.2),transparent_24%)]" />
          <div className="relative z-10">
            <Badge className="bg-white/12 text-white">
              <Sparkles className="h-3.5 w-3.5" />
              Beauty clinic ERP
            </Badge>
            <img src={logoInk} alt="A SINIEH" className="mt-10 w-56 rounded-[1.75rem] bg-[#f8f3e8] p-6" />
            <div className="mt-8 max-w-xl space-y-4">
              <h1 className="font-serif text-6xl leading-none text-white">Calm control for reception, treatments, and finance.</h1>
              <p className="text-base leading-7 text-white/74">
                A SINIEH’s desktop workspace keeps bookings, stock, invoices, and patient communication aligned without sacrificing dual-currency clarity.
              </p>
            </div>
          </div>

          <div className="relative z-10 grid gap-4 xl:grid-cols-3">
            <FeatureCard
              icon={ShieldCheck}
              title="Role aware"
              description="Admin and receptionist workflows stay visible only where they should be."
            />
            <FeatureCard
              icon={LockKeyhole}
              title="Local fallback"
              description="If backend auth is unavailable, the desktop override still keeps the clinic moving."
            />
            <FeatureCard
              icon={MessageCircleHeart}
              title="Patient follow-up"
              description="Reminders and care plans stay close to the treatment and invoice workflows."
            />
          </div>
        </div>

        <div className="flex items-center justify-center bg-[#fcfaf4] p-6 text-foreground sm:p-10">
          <Card className="w-full max-w-md border-border/70 bg-white/92">
            <CardContent className="p-8 sm:p-10">
              <div className="mb-8 space-y-3">
                <Badge variant="outline" className="bg-white">
                  Secure sign in
                </Badge>
                <h2 className="font-serif text-5xl leading-none text-foreground">Welcome back</h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  Sign in to the clinic workspace. If backend login is unavailable, usernames containing “reception” enter receptionist mode and all others enter admin mode.
                </p>
              </div>

              {error ? (
                <Alert variant="destructive" className="mb-6">
                  <AlertTitle>Sign-in failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              ) : null}

              <form className="space-y-4" onSubmit={submit}>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-foreground/90">Username</label>
                  <Input value={username} onChange={(event) => setUsername(event.target.value)} autoFocus required />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-foreground/90">Password</label>
                  <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
                </div>
                <Button className="w-full" disabled={busy}>
                  {busy ? 'Signing in...' : 'Sign in'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
