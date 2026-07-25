import {
  CalendarDays,
  LayoutDashboard,
  MessageCircle,
  Package,
  Receipt,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'

export const NAV_LINKS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, adminOnly: true },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/patients', label: 'Patients', icon: Users },
  { to: '/checkout', label: 'Checkout', icon: Receipt },
  { to: '/invoices', label: 'Invoices', icon: Receipt },
  { to: '/inventory', label: 'Inventory', icon: Package },
  { to: '/services', label: 'Treatments', icon: Sparkles },
  { to: '/expenses', label: 'Expenses', icon: Wallet, adminOnly: true },
  { to: '/whatsapp', label: 'WhatsApp', icon: MessageCircle },
]

export function getPageMeta(pathname) {
  if (pathname === '/') {
    return {
      title: 'Clinic Command Center',
      description: 'Track appointments, stock pressure, and separate USD and SYP performance at a glance.',
    }
  }

  const matched = NAV_LINKS.find((link) => link.to === pathname)
  if (matched) {
    return {
      title: matched.label,
      description: 'Modernized clinic workflow tools built for front-desk speed and clean financial visibility.',
    }
  }

  return {
    title: 'Clinic Workspace',
    description: 'Operational overview for admin and receptionist teams.',
  }
}
