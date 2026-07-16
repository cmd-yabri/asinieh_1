import { NavLink } from 'react-router-dom'
import logoCream from '../assets/logo-cream.png'
import { useAuth } from '../AuthContext.jsx'

const links = [
  { to: '/', label: 'Dashboard', ico: '◈', adminOnly: true },
  { to: '/appointments', label: 'Appointments', ico: '◷' },
  { to: '/patients', label: 'Patients', ico: '❀' },
  { to: '/checkout', label: 'Checkout', ico: '✦' },
  { to: '/invoices', label: 'Invoices', ico: '☰' },
  { to: '/inventory', label: 'Inventory', ico: '▣' },
  { to: '/services', label: 'Services', ico: '✧' },
  { to: '/expenses', label: 'Expenses', ico: '◇', adminOnly: true },
  { to: '/whatsapp', label: 'WhatsApp', ico: '✆' },
]

export default function Layout({ children }) {
  const { user, isAdmin, logout } = useAuth()
  return (
    <div className="layout">
      <aside className="sidebar">
        <img className="logo-img" src={logoCream} alt="A SINIEH" />
        <nav>
          {links
            .filter((l) => !l.adminOnly || isAdmin)
            .map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'}>
                <span className="nav-ico">{l.ico}</span>
                {l.label}
              </NavLink>
            ))}
        </nav>
        <div className="sidebar-footer">
          <span>
            {user.username} · {user.role === 'ADMIN' ? 'Admin' : 'Receptionist'}
          </span>
          <button className="btn btn-ghost" onClick={logout}>
            Sign out →
          </button>
        </div>
      </aside>
      <main className="content">{children}</main>
    </div>
  )
}
