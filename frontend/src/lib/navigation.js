import {
  CalendarDays,
  FolderKanban,
  LayoutDashboard,
  LineChart,
  MessageCircle,
  Package,
  PiggyBank,
  Receipt,
  Sparkles,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react'

export const NAV_LINKS = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, adminOnly: true },
  { to: '/appointments', labelKey: 'nav.appointments', icon: CalendarDays },
  { to: '/patients', labelKey: 'nav.patients', icon: Users },
  { to: '/cases', labelKey: 'nav.cases', icon: FolderKanban },
  { to: '/checkout', labelKey: 'nav.checkout', icon: Receipt },
  { to: '/inventory', labelKey: 'nav.inventory', icon: Package },
  { to: '/services', labelKey: 'nav.services', icon: Sparkles },
  { to: '/doctors', labelKey: 'nav.doctors', icon: Stethoscope, adminOnly: true },
  { to: '/treasury', labelKey: 'nav.treasury', icon: PiggyBank, adminOnly: true },
  { to: '/reporting', labelKey: 'nav.reporting', icon: LineChart, adminOnly: true },
  { to: '/expenses', labelKey: 'nav.expenses', icon: Wallet, adminOnly: true },
  { to: '/whatsapp', labelKey: 'nav.whatsapp', icon: MessageCircle },
]

export function getPageMeta(pathname, t) {
  if (pathname === '/') {
    return {
      title: t('nav.dashboard'),
      description: t('nav.dashboardDesc'),
    }
  }

  const matched = NAV_LINKS.find((link) => link.to === pathname)
  if (matched) {
    return {
      title: t(matched.labelKey),
      description: t('nav.genericDesc'),
    }
  }

  return {
    title: t('nav.workspaceTitle'),
    description: t('nav.workspaceDesc'),
  }
}
