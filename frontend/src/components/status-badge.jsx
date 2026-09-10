import { AlertTriangle, BadgeCheck, CircleSlash, Clock3 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge.jsx'
import { cn } from '@/lib/utils.js'

const PAYMENT_META = {
  PAID: { variant: 'success', icon: BadgeCheck },
  PARTIAL: { variant: 'warning', icon: Clock3 },
  UNPAID: { variant: 'destructive', icon: CircleSlash },
}

const APPOINTMENT_META = {
  SCHEDULED: { variant: 'warning', icon: Clock3 },
  COMPLETED: { variant: 'success', icon: BadgeCheck },
  CANCELLED: { variant: 'destructive', icon: AlertTriangle },
}

export function PaymentStatusBadge({ status, className }) {
  const { t } = useTranslation()
  const meta = PAYMENT_META[status] || { variant: 'outline', icon: Clock3 }
  const Icon = meta.icon
  return (
    <Badge variant={meta.variant} className={cn('gap-1.5', className)}>
      <Icon className="h-3.5 w-3.5" />
      {t(`domain.paymentStatus.${status}`, status)}
    </Badge>
  )
}

export function AppointmentStatusBadge({ status, className }) {
  const { t } = useTranslation()
  const meta = APPOINTMENT_META[status] || { variant: 'outline', icon: Clock3 }
  const Icon = meta.icon
  return (
    <Badge variant={meta.variant} className={cn('gap-1.5', className)}>
      <Icon className="h-3.5 w-3.5" />
      {t(`domain.appointmentStatus.${status}`, status)}
    </Badge>
  )
}
