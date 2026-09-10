import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowDownLeft, ArrowUpRight, PiggyBank } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Input } from '@/components/ui/input.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.jsx'
import { formatDate, formatNumber } from '@/lib/format.js'

function money(currency, value) {
  return currency === 'USD' ? `$${formatNumber(value)}` : `${formatNumber(value)} SYP`
}

function BoxCard({ box, onSaveOpening }) {
  const { t } = useTranslation()
  const [opening, setOpening] = useState(String(box.opening_balance))
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    await onSaveOpening(box.currency, opening)
    setSaving(false)
  }

  return (
    <Card className="border-primary/15 bg-gradient-to-br from-primary to-[#163c33] text-primary-foreground">
      <CardContent className="space-y-4 p-6">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">{t('treasury.cashBox', { currency: box.currency })}</p>
          <PiggyBank className="h-5 w-5 text-primary-foreground/80" />
        </div>
        <p className="text-4xl font-semibold">{money(box.currency, box.balance)}</p>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div>
            <p className="text-primary-foreground/60">{t('treasury.opening')}</p>
            <p className="font-semibold">{money(box.currency, box.opening_balance)}</p>
          </div>
          <div>
            <p className="text-primary-foreground/60">{t('treasury.in')}</p>
            <p className="font-semibold text-emerald-300">+{money(box.currency, box.received)}</p>
          </div>
          <div>
            <p className="text-primary-foreground/60">{t('treasury.out')}</p>
            <p className="font-semibold text-rose-300">−{money(box.currency, box.paid_out)}</p>
          </div>
        </div>
        <div className="flex items-end gap-2 rounded-2xl bg-white/10 p-3">
          <FormField label={t('treasury.setOpeningBalance')} className="flex-1 [&_label]:text-primary-foreground/70">
            <Input
              type="number"
              step="0.01"
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
              className="bg-white/90 text-foreground"
            />
          </FormField>
          <Button variant="secondary" onClick={save} disabled={saving} className="bg-white/92 text-foreground hover:bg-white">
            {saving ? '...' : t('treasury.save')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function MovementTable({ currency, movements }) {
  const { t } = useTranslation()
  if (!movements.length) {
    return <EmptyState icon={PiggyBank} title={t('treasury.noMovements')} description={t('treasury.noMovementsDesc')} />
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t('treasury.colDate')}</TableHead>
          <TableHead>{t('treasury.colDetail')}</TableHead>
          <TableHead className="text-end">{t('treasury.colAmount')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {movements.map((m, idx) => (
          <TableRow key={idx}>
            <TableCell>{formatDate(m.date)}</TableCell>
            <TableCell>
              <span className="inline-flex items-center gap-2">
                {m.direction === 'IN' ? (
                  <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ArrowUpRight className="h-4 w-4 text-rose-600" />
                )}
                {m.label}
              </span>
            </TableCell>
            <TableCell className={`text-end font-semibold ${m.direction === 'IN' ? 'text-emerald-600' : 'text-rose-600'}`}>
              {m.direction === 'IN' ? '+' : '−'}
              {money(currency, m.amount)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export default function Treasury() {
  const { t } = useTranslation()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  function load() {
    return api.get('treasury/').then((r) => setData(r.data))
  }

  useEffect(() => {
    load()
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }, [])

  async function saveOpening(currency, opening) {
    try {
      await api.put(`treasury/${currency}/opening/`, { opening_balance: opening || '0' })
      toast.success(t('treasury.openingUpdated', { currency }))
      load()
    } catch (err) {
      toast.error(errorText(err))
    }
  }

  if (loading) {
    return <Skeleton className="h-[30rem] w-full rounded-[1.75rem]" />
  }

  if (error || !data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t('treasury.couldNotLoad')}</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    )
  }

  const usdMovements = data.movements_usd
  const sypMovements = data.movements_syp

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('treasury.eyebrow')} title={t('treasury.title')} description={t('treasury.description')} />

      <div className="grid gap-4 lg:grid-cols-2">
        {data.boxes.map((box) => (
          <BoxCard key={box.currency} box={box} onSaveOpening={saveOpening} />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('treasury.usdMovements')}</CardTitle>
            <CardDescription>{t('treasury.usdMovementsDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <MovementTable currency="USD" movements={usdMovements} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('treasury.sypMovements')}</CardTitle>
            <CardDescription>{t('treasury.sypMovementsDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <MovementTable currency="SYP" movements={sypMovements} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
