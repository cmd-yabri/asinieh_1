import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarDays,
  DatabaseBackup,
  FolderKanban,
  ShieldAlert,
  WalletCards,
} from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import PageHeader from '@/components/page-header.jsx'
import { AppointmentStatusBadge, PaymentStatusBadge } from '@/components/status-badge.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip.jsx'
import { formatDate, formatSYP, formatTime, formatUSD } from '@/lib/format.js'

function MetricCard({ label, value, subvalue, icon: Icon, tone = 'default' }) {
  const toneClass =
    tone === 'primary'
      ? 'border-primary/15 bg-gradient-to-br from-primary to-[#163c33] text-primary-foreground'
      : tone === 'warning'
        ? 'border-warning/20 bg-warning-soft'
        : 'border-border/80 bg-white/85'

  return (
    <Card className={toneClass}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className={`text-xs font-semibold uppercase tracking-[0.18em] ${tone === 'primary' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
              {label}
            </p>
            <p className={`mt-3 text-2xl font-semibold ${tone === 'primary' ? 'text-primary-foreground' : 'text-foreground'}`}>{value}</p>
            {subvalue ? (
              <p className={`mt-1 text-sm ${tone === 'primary' ? 'text-primary-foreground/72' : 'text-muted-foreground'}`}>{subvalue}</p>
            ) : null}
          </div>
          <div className={`rounded-2xl p-3 ${tone === 'primary' ? 'bg-white/12' : tone === 'warning' ? 'bg-warning/10 text-warning' : 'bg-accent text-accent-foreground'}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-12 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-36 rounded-[1.75rem]" />
        ))}
      </div>
      <Skeleton className="h-[28rem] rounded-[1.75rem]" />
    </div>
  )
}

export default function Dashboard() {
  const { t } = useTranslation()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get('dashboard/analytics/')
      .then((res) => setData(res.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }, [])

  async function runBackup() {
    const toastId = toast.loading(t('dashboard.runningBackup'))
    try {
      const { data: backup } = await api.post('backup/run/')
      toast.success(`${backup.detail} (${backup.file})`, { id: toastId })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  async function sendReminders() {
    const toastId = toast.loading(t('dashboard.checkingReminders'))
    try {
      const { data: result } = await api.post('appointments/reminders/run/')
      // The sweep queues, then sends what it can within the hourly cap, so
      // report both numbers rather than implying everything already landed.
      toast.success(
        result.queued === 0
          ? t('dashboard.noRemindersDue')
          : t('dashboard.remindersQueued', { queued: result.queued, sent: result.sent }),
        { id: toastId },
      )
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  if (loading || !data) {
    if (error) {
      return (
        <Alert variant="destructive">
          <AlertTitle>{t('dashboard.failedToLoad')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )
    }
    return <DashboardSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('dashboard.eyebrow')}
        title={t('dashboard.title')}
        description={t('dashboard.description', { date: formatDate(data.today) })}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/reporting">
                <WalletCards className="h-4 w-4" />
                {t('dashboard.fullReport')}
              </Link>
            </Button>
            <Button variant="outline" onClick={sendReminders}>
              <BellRing className="h-4 w-4" />
              {t('dashboard.sendDueReminders')}
            </Button>
            <Button onClick={runBackup}>
              <DatabaseBackup className="h-4 w-4" />
              {t('dashboard.runBackup')}
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label={t('dashboard.receivedToday')}
          value={formatUSD(data.revenue_today_usd)}
          subvalue={formatSYP(data.revenue_today_syp)}
          icon={WalletCards}
          tone="primary"
        />
        <MetricCard
          label={t('dashboard.outstanding')}
          value={formatUSD(data.outstanding_usd)}
          subvalue={t('dashboard.outstandingOwed', { amount: formatSYP(data.outstanding_syp) })}
          icon={FolderKanban}
          tone={Number(data.outstanding_usd) > 0 || Number(data.outstanding_syp) > 0 ? 'warning' : 'default'}
        />
        <MetricCard
          label={t('dashboard.appointmentsToday')}
          value={`${data.appointments_today.length}`}
          subvalue={t('dashboard.paymentsTakenToday', { count: data.payments_today })}
          icon={CalendarDays}
        />
        <MetricCard
          label={t('dashboard.lowStock')}
          value={`${data.low_stock_items.length}`}
          subvalue={t('dashboard.openCases', { count: data.open_cases })}
          icon={AlertTriangle}
          tone={data.low_stock_items.length ? 'warning' : 'default'}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr,0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.todaysSchedule')}</CardTitle>
            <CardDescription>{t('dashboard.todaysScheduleDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.appointments_today.length === 0 ? (
              <EmptyState icon={CalendarDays} title={t('dashboard.noAppointmentsBooked')} description={t('dashboard.calendarClear')} />
            ) : (
              <div className="space-y-3">
                {data.appointments_today.map((appointment) => (
                  <div
                    key={appointment.id}
                    className="flex flex-col gap-4 rounded-[1.5rem] border border-border/70 bg-white/75 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-lg font-semibold">{formatTime(appointment.scheduled_at)}</p>
                        <AppointmentStatusBadge status={appointment.status || 'SCHEDULED'} />
                        {appointment.case_payment_status ? (
                          <PaymentStatusBadge status={appointment.case_payment_status} />
                        ) : null}
                      </div>
                      <p className="font-semibold text-foreground">{appointment.patient_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {appointment.case_title || appointment.service_name || t('dashboard.consultation')}{' '}
                        {t('dashboard.withDoctor', { doctor: appointment.doctor_name })}
                      </p>
                    </div>
                    <Button variant="ghost" asChild>
                      <Link to="/appointments">
                        {t('dashboard.openSchedule')}
                        <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t('dashboard.inventoryPressure')}</CardTitle>
              <CardDescription>{t('dashboard.inventoryPressureDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.low_stock_items.length === 0 ? (
                <Alert variant="success">
                  <AlertTitle>{t('dashboard.healthyStock')}</AlertTitle>
                  <AlertDescription>{t('dashboard.healthyStockDesc')}</AlertDescription>
                </Alert>
              ) : (
                data.low_stock_items.map((item) => (
                  <Alert key={item.id} variant="warning" className="flex items-start gap-3">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button type="button" className="mt-0.5 rounded-full bg-warning/10 p-2 text-warning">
                          <ShieldAlert className="h-4 w-4" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>{t('dashboard.stockWarningTooltip')}</TooltipContent>
                    </Tooltip>
                    <div className="flex-1">
                      <AlertTitle>{item.name}</AlertTitle>
                      <AlertDescription>
                        {t('dashboard.stockLeft', {
                          qty: item.stock_quantity,
                          unit: t(`domain.inventoryUnits.${item.unit}`, item.unit.toLowerCase()),
                          min: item.minimum_threshold,
                        })}
                      </AlertDescription>
                    </div>
                  </Alert>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('dashboard.quickActions')}</CardTitle>
              <CardDescription>{t('dashboard.quickActionsDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/cases">
                  {t('dashboard.cases')}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/checkout">
                  {t('dashboard.collectPayment')}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/treasury">
                  {t('dashboard.cashBoxes')}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/reporting">
                  {t('dashboard.reporting')}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
