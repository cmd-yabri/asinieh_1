import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api, { errorText } from '../api.js'
import PageHeader from '@/components/page-header.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Input } from '@/components/ui/input.jsx'
import FormField from '@/components/form-field.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.jsx'
import { formatDate, formatSYP, formatUSD } from '@/lib/format.js'

const ROW_KEYS = [
  { key: 'revenue', labelKey: 'reporting.rowRevenue', tone: 'in' },
  { key: 'expenses', labelKey: 'reporting.rowExpenses', tone: 'out' },
  { key: 'doctor_payouts', labelKey: 'reporting.rowDoctorPayouts', tone: 'muted' },
  { key: 'material_cost', labelKey: 'reporting.rowMaterialCost', tone: 'muted' },
  { key: 'discount', labelKey: 'reporting.rowDiscount', tone: 'muted' },
  { key: 'gross_margin', labelKey: 'reporting.rowGrossMargin', tone: 'sub' },
  { key: 'net_profit', labelKey: 'reporting.rowNetProfit', tone: 'total' },
]

function ReportTable({ report }) {
  const { t } = useTranslation()
  if (!report) return null
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] bg-secondary/70 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t('reporting.reportWindow')}</p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            {t('reporting.windowRange', { start: formatDate(report.start), end: formatDate(report.end) })}
          </p>
        </div>
        <p className="max-w-sm text-sm text-muted-foreground">{t('reporting.cashBasedNote')}</p>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('reporting.colMetric')}</TableHead>
            <TableHead>USD</TableHead>
            <TableHead>SYP</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROW_KEYS.map((row) => {
            const rowClass =
              row.tone === 'total'
                ? 'bg-accent/40 font-semibold'
                : row.tone === 'sub'
                  ? 'font-medium'
                  : row.tone === 'muted'
                    ? 'text-muted-foreground'
                    : ''
            return (
              <TableRow key={row.key} className={rowClass}>
                <TableCell>{t(row.labelKey)}</TableCell>
                <TableCell>{formatUSD(report[`${row.key}_usd`])}</TableCell>
                <TableCell>{formatSYP(report[`${row.key}_syp`])}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

const iso = (d) => d.toISOString().slice(0, 10)

export default function Reporting() {
  const { t } = useTranslation()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [start, setStart] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 29)
    return iso(d)
  })
  const [end, setEnd] = useState(() => iso(new Date()))

  function load() {
    setLoading(true)
    api
      .get('reports/financial/', { params: { start, end } })
      .then((r) => setData(r.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (loading && !data) {
    return <Skeleton className="h-[32rem] w-full rounded-[1.75rem]" />
  }

  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t('reporting.couldNotLoad')}</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('reporting.eyebrow')} title={t('reporting.title')} description={t('reporting.description')} />

      <Card>
        <CardHeader>
          <CardTitle>{t('reporting.customRange')}</CardTitle>
          <CardDescription>{t('reporting.customRangeDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-3">
            <FormField label={t('reporting.from')} className="w-full sm:w-44">
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </FormField>
            <FormField label={t('reporting.to')} className="w-full sm:w-44">
              <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </FormField>
            <Button onClick={load} disabled={loading} className="w-full sm:w-auto">
              {loading ? t('reporting.loading') : t('reporting.updateReport')}
            </Button>
          </div>
          <div className="mt-6">
            <ReportTable report={data?.custom} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('reporting.standardPeriods')}</CardTitle>
          <CardDescription>{t('reporting.standardPeriodsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="daily">
            <TabsList>
              <TabsTrigger value="daily">{t('reporting.daily')}</TabsTrigger>
              <TabsTrigger value="weekly">{t('reporting.weekly')}</TabsTrigger>
              <TabsTrigger value="monthly">{t('reporting.monthly')}</TabsTrigger>
              <TabsTrigger value="quarterly">{t('reporting.quarterly')}</TabsTrigger>
            </TabsList>
            <TabsContent value="daily" className="mt-4">
              <ReportTable report={data?.presets.daily} />
            </TabsContent>
            <TabsContent value="weekly" className="mt-4">
              <ReportTable report={data?.presets.weekly} />
            </TabsContent>
            <TabsContent value="monthly" className="mt-4">
              <ReportTable report={data?.presets.monthly} />
            </TabsContent>
            <TabsContent value="quarterly" className="mt-4">
              <ReportTable report={data?.presets.quarterly} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
