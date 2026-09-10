import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Boxes, Pencil, Search, ShieldAlert } from 'lucide-react'
import api, { errorText } from '../api.js'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import EmptyState from '@/components/empty-state.jsx'
import { Input } from '@/components/ui/input.jsx'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.jsx'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip.jsx'
import { INVENTORY_UNITS } from '@/lib/domain.js'
import { formatNumber, formatSYP, formatUSD } from '@/lib/format.js'

const empty = {
  name: '',
  stock_quantity: '0',
  unit: 'UNITS',
  cost_price_usd: '0',
  cost_price_syp: '0',
  minimum_threshold: '0',
}

function InventorySkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-12 w-72 max-w-full" />
        <Skeleton className="h-5 w-[34rem] max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-32 rounded-[1.75rem]" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[0.9fr,1.1fr]">
        <Skeleton className="h-[32rem] rounded-[1.75rem]" />
        <Skeleton className="h-[32rem] rounded-[1.75rem]" />
      </div>
    </div>
  )
}

function SummaryCard({ label, value, note }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <p className="mt-3 text-2xl font-semibold">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  )
}

export default function Inventory() {
  const { t } = useTranslation()
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [onlyLow, setOnlyLow] = useState(false)

  function load() {
    setLoading(true)
    setError('')
    api
      .get('inventory/')
      .then((response) => setItems(response.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')

    try {
      if (editingId) {
        await api.put(`inventory/${editingId}/`, form)
      } else {
        await api.post('inventory/', form)
      }
      setForm(empty)
      setEditingId(null)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  function resetForm() {
    setEditingId(null)
    setForm(empty)
  }

  const lowStockItems = useMemo(() => items.filter((item) => item.is_low_stock), [items])
  const visibleItems = useMemo(
    () =>
      items.filter(
        (item) => item.name.toLowerCase().includes(search.toLowerCase()) && (!onlyLow || item.is_low_stock),
      ),
    [items, search, onlyLow],
  )

  if (loading && !items.length) {
    return <InventorySkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('inventory.eyebrow')} title={t('inventory.title')} description={t('inventory.description')} />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('inventory.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label={t('inventory.trackedItems')} value={items.length} note={t('inventory.trackedItemsNote')} />
        <SummaryCard
          label={t('inventory.lowStockItems')}
          value={lowStockItems.length}
          note={lowStockItems.length ? t('inventory.lowStockNoteWarn') : t('inventory.lowStockNoteOk')}
        />
        <SummaryCard
          label={t('inventory.thresholdDiscipline')}
          value={`${items.filter((item) => Number(item.minimum_threshold) > 0).length}/${items.length || 0}`}
          note={t('inventory.thresholdDisciplineNote')}
        />
      </div>

      {lowStockItems.length ? (
        <Alert variant="warning">
          <AlertTitle>{t('inventory.serviceWarningTitle')}</AlertTitle>
          <AlertDescription>{t('inventory.serviceWarningDesc', { count: lowStockItems.length })}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.9fr,1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? t('inventory.editItem') : t('inventory.addItem')}</CardTitle>
            <CardDescription>{t('inventory.formDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label={t('inventory.itemName')} required>
                <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={t('inventory.stockQuantity')}>
                  <Input
                    type="number"
                    step="0.01"
                    value={form.stock_quantity}
                    onChange={(event) => setForm({ ...form, stock_quantity: event.target.value })}
                  />
                </FormField>

                <FormField label={t('inventory.unit')}>
                  <Select value={form.unit} onValueChange={(value) => setForm({ ...form, unit: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {INVENTORY_UNITS.map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {t(`domain.inventoryUnits.${unit}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={t('inventory.costPriceUsd')}>
                  <Input
                    type="number"
                    step="0.01"
                    value={form.cost_price_usd}
                    onChange={(event) => setForm({ ...form, cost_price_usd: event.target.value })}
                  />
                </FormField>
                <FormField label={t('inventory.costPriceSyp')}>
                  <Input
                    type="number"
                    step="0.01"
                    value={form.cost_price_syp}
                    onChange={(event) => setForm({ ...form, cost_price_syp: event.target.value })}
                  />
                </FormField>
              </div>

              <FormField label={t('inventory.minThreshold')} hint={t('inventory.minThresholdHint')}>
                <Input
                  type="number"
                  step="0.01"
                  value={form.minimum_threshold}
                  onChange={(event) => setForm({ ...form, minimum_threshold: event.target.value })}
                />
              </FormField>

              <div className="flex flex-wrap gap-3">
                <Button type="submit">{editingId ? t('inventory.saveItem') : t('inventory.addItem')}</Button>
                {editingId ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    {t('inventory.cancelEdit')}
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>{t('inventory.stockTable')}</CardTitle>
                <CardDescription>{t('inventory.stockTableDesc')}</CardDescription>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-[200px]">
                  <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input className="ps-9" placeholder={t('inventory.searchItem')} value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <Button variant={onlyLow ? 'default' : 'outline'} onClick={() => setOnlyLow((v) => !v)}>
                  <AlertTriangle className="h-4 w-4" />
                  {t('inventory.lowStockOnly')}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!visibleItems.length ? (
              <EmptyState icon={Boxes} title={t('inventory.noItems')} description={t('inventory.noItemsDesc')} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('inventory.colItem')}</TableHead>
                    <TableHead>{t('inventory.colStock')}</TableHead>
                    <TableHead>{t('inventory.colUsdCost')}</TableHead>
                    <TableHead>{t('inventory.colSypCost')}</TableHead>
                    <TableHead>{t('inventory.colThreshold')}</TableHead>
                    <TableHead className="text-end">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleItems.map((item) => (
                    <TableRow key={item.id} className={item.is_low_stock ? 'bg-warning-soft/70' : ''}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {item.is_low_stock ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button type="button" className="rounded-full bg-warning/10 p-2 text-warning">
                                  <ShieldAlert className="h-4 w-4" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent>{t('inventory.belowThreshold')}</TooltipContent>
                            </Tooltip>
                          ) : null}
                          <div>
                            <p className="font-semibold text-foreground">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {t('inventory.trackedIn', { unit: t(`domain.inventoryUnits.${item.unit}`, item.unit.toLowerCase()) })}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{formatNumber(item.stock_quantity)}</span>
                          <Badge variant="outline">{t(`domain.inventoryUnits.${item.unit}`, item.unit.toLowerCase())}</Badge>
                        </div>
                      </TableCell>
                      <TableCell>{formatUSD(item.cost_price_usd)}</TableCell>
                      <TableCell>{formatSYP(item.cost_price_syp)}</TableCell>
                      <TableCell>
                        {Number(item.minimum_threshold) > 0 ? (
                          <span className="inline-flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 text-warning" />
                            {formatNumber(item.minimum_threshold)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{t('inventory.notSet')}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingId(item.id)
                            setForm({
                              name: item.name,
                              stock_quantity: item.stock_quantity,
                              unit: item.unit,
                              cost_price_usd: item.cost_price_usd,
                              cost_price_syp: item.cost_price_syp,
                              minimum_threshold: item.minimum_threshold,
                            })
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                          {t('common.edit')}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
