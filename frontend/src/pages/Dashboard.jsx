import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  DatabaseBackup,
  ReceiptText,
  ShieldAlert,
  WalletCards,
} from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import CurrencyPair from '@/components/currency-pair.jsx'
import EmptyState from '@/components/empty-state.jsx'
import PageHeader from '@/components/page-header.jsx'
import { AppointmentStatusBadge } from '@/components/status-badge.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.jsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip.jsx'
import { formatDate, formatSYP, formatTime, formatUSD } from '@/lib/format.js'

function FinancialTable({ data }) {
  if (!data) return null

  const rows = [
    { label: 'Revenue', usd: data.revenue_usd, syp: data.revenue_syp },
    { label: 'Material costs', usd: data.material_cost_usd, syp: data.material_cost_syp },
    { label: 'Expenses', usd: data.expenses_usd, syp: data.expenses_syp },
    { label: 'Doctor payouts', usd: data.doctor_payouts_usd, syp: data.doctor_payouts_syp },
    { label: 'Net profit', usd: data.net_profit_usd, syp: data.net_profit_syp, emphasis: true },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] bg-secondary/70 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Report window</p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {formatDate(data.start)} to {formatDate(data.end)}
          </p>
        </div>
        <p className="max-w-sm text-sm text-muted-foreground">
          USD and SYP remain separate throughout the report so the desk never blends the clinic ledgers.
        </p>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Metric</TableHead>
            <TableHead>USD ledger</TableHead>
            <TableHead>SYP ledger</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.label} className={row.emphasis ? 'bg-accent/40 font-semibold' : ''}>
              <TableCell>{row.label}</TableCell>
              <TableCell>{formatUSD(row.usd)}</TableCell>
              <TableCell>{formatSYP(row.syp)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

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
        <Skeleton className="h-5 w-[38rem] max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-36 rounded-[1.75rem]" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.15fr,0.85fr]">
        <Skeleton className="h-[28rem] rounded-[1.75rem]" />
        <Skeleton className="h-[28rem] rounded-[1.75rem]" />
      </div>
    </div>
  )
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    api
      .get('dashboard/analytics/')
      .then((res) => {
        if (!active) return
        setData(res.data)
      })
      .catch((err) => {
        if (!active) return
        setError(errorText(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function runBackup() {
    const toastId = toast.loading('Running manual backup...')
    try {
      const { data: backup } = await api.post('backup/run/')
      toast.success(`${backup.detail} (${backup.file})`, { id: toastId })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  if (loading || !data) {
    return <DashboardSkeleton />
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Dashboard failed to load</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }

  const daily = data.financials.daily

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dashboard"
        title="Clinic command center"
        description={`Overview for ${formatDate(data.today)} with low-stock alerts, daily appointments, and separated USD/SYP performance.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/checkout">
                <ReceiptText className="h-4 w-4" />
                New checkout
              </Link>
            </Button>
            <Button onClick={runBackup}>
              <DatabaseBackup className="h-4 w-4" />
              Run backup
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Revenue today"
          value={formatUSD(daily.revenue_usd)}
          subvalue={`Net ${formatUSD(daily.net_profit_usd)}`}
          icon={WalletCards}
          tone="primary"
        />
        <MetricCard
          label="Revenue today"
          value={formatSYP(daily.revenue_syp)}
          subvalue={`Net ${formatSYP(daily.net_profit_syp)}`}
          icon={WalletCards}
          tone="primary"
        />
        <MetricCard
          label="Appointments"
          value={`${data.appointments_today.length}`}
          subvalue={`${data.invoices_today} invoice(s) issued today`}
          icon={CalendarDays}
        />
        <MetricCard
          label="Low stock"
          value={`${data.low_stock_items.length}`}
          subvalue="Inventory-linked services may be blocked soon"
          icon={AlertTriangle}
          tone={data.low_stock_items.length ? 'warning' : 'default'}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr,0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>Today’s schedule</CardTitle>
            <CardDescription>Front-desk appointments with treatment context and current booking status.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.appointments_today.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No appointments booked"
                description="The calendar is clear for today. New bookings will show up here automatically."
              />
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
                      </div>
                      <p className="font-semibold text-foreground">{appointment.patient_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {appointment.service_name || 'Consultation'} with {appointment.doctor_name}
                      </p>
                    </div>
                    <Button variant="ghost" asChild>
                      <Link to="/appointments">
                        Open schedule
                        <ArrowRight className="h-4 w-4" />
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
              <CardTitle>Inventory pressure</CardTitle>
              <CardDescription>Warnings for services that depend on stock-linked materials.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.low_stock_items.length === 0 ? (
                <Alert variant="success">
                  <AlertTitle>Healthy stock levels</AlertTitle>
                  <AlertDescription>All tracked inventory items are currently above their warning threshold.</AlertDescription>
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
                      <TooltipContent>Inventory-linked treatment warning</TooltipContent>
                    </Tooltip>
                    <div className="flex-1">
                      <AlertTitle>{item.name}</AlertTitle>
                      <AlertDescription>
                        {item.stock_quantity} {item.unit.toLowerCase()} left with a minimum threshold of {item.minimum_threshold}.
                      </AlertDescription>
                    </div>
                  </Alert>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick actions</CardTitle>
              <CardDescription>Fast paths for reception and admin workflows.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/patients">
                  Patient records
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/inventory">
                  Inventory
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/invoices">
                  Invoices
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="justify-between rounded-2xl px-4">
                <Link to="/whatsapp">
                  WhatsApp
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Financial reporting</CardTitle>
          <CardDescription>Daily, weekly, and quarterly rollups with USD and SYP kept side by side.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="daily">
            <TabsList>
              <TabsTrigger value="daily">Daily</TabsTrigger>
              <TabsTrigger value="weekly">Weekly</TabsTrigger>
              <TabsTrigger value="quarterly">Quarterly</TabsTrigger>
            </TabsList>
            <TabsContent value="daily">
              <div className="mb-4 grid gap-4 lg:grid-cols-[1.1fr,0.9fr]">
                <CurrencyPair usd={daily.revenue_usd} syp={daily.revenue_syp} />
                <CurrencyPair usd={daily.net_profit_usd} syp={daily.net_profit_syp} />
              </div>
              <FinancialTable data={data.financials.daily} />
            </TabsContent>
            <TabsContent value="weekly">
              <FinancialTable data={data.financials.weekly} />
            </TabsContent>
            <TabsContent value="quarterly">
              <FinancialTable data={data.financials.quarterly} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
