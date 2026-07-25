import { AlertTriangle, BadgeCheck, CircleSlash, Clock3 } from 'lucide-react'
import { Badge } from '@/components/ui/badge.jsx'
import { APPOINTMENT_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '@/lib/domain.js'
import { cn } from '@/lib/utils.js'

const PAYMENT_META = {
  PAID: { label: PAYMENT_STATUS_LABELS.PAID, variant: 'success', icon: BadgeCheck },
  PARTIAL: { label: PAYMENT_STATUS_LABELS.PARTIAL, variant: 'warning', icon: Clock3 },
  UNPAID: { label: PAYMENT_STATUS_LABELS.UNPAID, variant: 'destructive', icon: CircleSlash },
}

const APPOINTMENT_META = {
  SCHEDULED: { label: APPOINTMENT_STATUS_LABELS.SCHEDULED, variant: 'warning', icon: Clock3 },
  COMPLETED: { label: APPOINTMENT_STATUS_LABELS.COMPLETED, variant: 'success', icon: BadgeCheck },
  CANCELLED: { label: APPOINTMENT_STATUS_LABELS.CANCELLED, variant: 'destructive', icon: AlertTriangle },
}

export function PaymentStatusBadge({ status, className }) {
  const meta = PAYMENT_META[status] || { label: status, variant: 'outline', icon: Clock3 }
  const Icon = meta.icon
  return (
    <Badge variant={meta.variant} className={cn('gap-1.5', className)}>
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </Badge>
  )
}

export function AppointmentStatusBadge({ status, className }) {
  const meta = APPOINTMENT_META[status] || { label: status, variant: 'outline', icon: Clock3 }
  const Icon = meta.icon
  return (
    <Badge variant={meta.variant} className={cn('gap-1.5', className)}>
      <Icon className="h-3.5 w-3.5" />
      {meta.label}
    </Badge>
  )
}
