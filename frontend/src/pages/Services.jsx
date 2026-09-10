import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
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
import { formatSYP, formatUSD } from '@/lib/format.js'

const empty = {
  name: '',
  base_cost_usd: '0',
  base_cost_syp: '0',
  selling_price_usd: '0',
  selling_price_syp: '0',
  service_materials: [],
}

function ServicesSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-20 w-full rounded-[1.75rem]" />
      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Skeleton className="h-[34rem] rounded-[1.75rem]" />
        <Skeleton className="h-[34rem] rounded-[1.75rem]" />
      </div>
    </div>
  )
}

export default function Services() {
  const { t } = useTranslation()
  const [services, setServices] = useState([])
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  function load() {
    setLoading(true)
    setError('')
    Promise.all([api.get('services/'), api.get('inventory/')])
      .then(([servicesResponse, inventoryResponse]) => {
        setServices(servicesResponse.data)
        setItems(inventoryResponse.data)
      })
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  // Live cost/margin preview for the current form.
  const preview = useMemo(() => {
    let matUsd = 0
    let matSyp = 0
    for (const m of form.service_materials) {
      const item = items.find((i) => i.id === Number(m.inventory_item))
      if (item) {
        matUsd += Number(item.cost_price_usd) * Number(m.quantity_used || 0)
        matSyp += Number(item.cost_price_syp) * Number(m.quantity_used || 0)
      }
    }
    const costUsd = matUsd + Number(form.base_cost_usd || 0)
    const costSyp = matSyp + Number(form.base_cost_syp || 0)
    return {
      matUsd,
      matSyp,
      costUsd,
      costSyp,
      marginUsd: Number(form.selling_price_usd || 0) - costUsd,
      marginSyp: Number(form.selling_price_syp || 0) - costSyp,
    }
  }, [form, items])

  async function submit(event) {
    event.preventDefault()
    setError('')
    const payload = {
      name: form.name,
      base_cost_usd: form.base_cost_usd || '0',
      base_cost_syp: form.base_cost_syp || '0',
      selling_price_usd: form.selling_price_usd || '0',
      selling_price_syp: form.selling_price_syp || '0',
      service_materials: form.service_materials
        .filter((m) => m.inventory_item)
        .map((m) => ({ inventory_item: Number(m.inventory_item), quantity_used: m.quantity_used })),
    }
    try {
      if (editingId) {
        await api.put(`services/${editingId}/`, payload)
      } else {
        await api.post('services/', payload)
      }
      setForm(empty)
      setEditingId(null)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  function startEdit(service) {
    setEditingId(service.id)
    setForm({
      name: service.name,
      base_cost_usd: String(service.base_cost_usd),
      base_cost_syp: String(service.base_cost_syp),
      selling_price_usd: String(service.selling_price_usd),
      selling_price_syp: String(service.selling_price_syp),
      service_materials: service.service_materials.map((m) => ({
        inventory_item: String(m.inventory_item),
        quantity_used: String(m.quantity_used),
      })),
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(empty)
  }

  const filtered = useMemo(
    () => services.filter((s) => s.name.toLowerCase().includes(search.toLowerCase())),
    [services, search],
  )

  if (loading && !services.length) {
    return <ServicesSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('services.eyebrow')} title={t('services.title')} description={t('services.description')} />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('services.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? t('services.editTreatment') : t('services.createTreatment')}</CardTitle>
            <CardDescription>{t('services.formDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label={t('services.treatmentName')} required>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={t('services.baseCostUsd')} hint={t('services.baseCostHint')}>
                  <Input type="number" step="0.01" value={form.base_cost_usd} onChange={(e) => setForm({ ...form, base_cost_usd: e.target.value })} />
                </FormField>
                <FormField label={t('services.baseCostSyp')}>
                  <Input type="number" step="0.01" value={form.base_cost_syp} onChange={(e) => setForm({ ...form, base_cost_syp: e.target.value })} />
                </FormField>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={t('services.sellingPriceUsd')}>
                  <Input type="number" step="0.01" value={form.selling_price_usd} onChange={(e) => setForm({ ...form, selling_price_usd: e.target.value })} />
                </FormField>
                <FormField label={t('services.sellingPriceSyp')}>
                  <Input type="number" step="0.01" value={form.selling_price_syp} onChange={(e) => setForm({ ...form, selling_price_syp: e.target.value })} />
                </FormField>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t('services.materialsUsed')}</p>
                    <p className="text-xs text-muted-foreground">{t('services.materialsUsedDesc')}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setForm({ ...form, service_materials: [...form.service_materials, { inventory_item: '', quantity_used: '1' }] })}
                  >
                    <Plus className="h-4 w-4" />
                    {t('services.addMaterial')}
                  </Button>
                </div>

                {!form.service_materials.length ? (
                  <EmptyState icon={Sparkles} title={t('services.noMaterials')} description={t('services.noMaterialsDesc')} />
                ) : (
                  form.service_materials.map((material, index) => (
                    <div key={index} className="grid gap-3 rounded-[1.5rem] border border-border/70 bg-white/70 p-4 md:grid-cols-[1fr,160px,auto]">
                      <FormField label={t('services.item')}>
                        <Select
                          value={material.inventory_item}
                          onValueChange={(v) =>
                            setForm({
                              ...form,
                              service_materials: form.service_materials.map((m, i) => (i === index ? { ...m, inventory_item: v } : m)),
                            })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={t('services.chooseItem')} />
                          </SelectTrigger>
                          <SelectContent>
                            {items.map((item) => (
                              <SelectItem key={item.id} value={String(item.id)}>
                                {item.name} ({t(`domain.inventoryUnits.${item.unit}`, item.unit.toLowerCase())})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormField>
                      <FormField label={t('services.qtyUsed')}>
                        <Input
                          type="number"
                          step="0.01"
                          value={material.quantity_used}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              service_materials: form.service_materials.map((m, i) => (i === index ? { ...m, quantity_used: e.target.value } : m)),
                            })
                          }
                        />
                      </FormField>
                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          className="w-full"
                          onClick={() => setForm({ ...form, service_materials: form.service_materials.filter((_, i) => i !== index) })}
                        >
                          <Trash2 className="h-4 w-4" />
                          {t('services.remove')}
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-[1.5rem] border border-border/70 bg-secondary/50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t('services.livePricing')}</p>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div className="flex justify-between"><span className="text-muted-foreground">{t('services.materialCost')}</span><span className="font-semibold">{formatUSD(preview.matUsd)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">{t('services.materialCost')}</span><span className="font-semibold">{formatSYP(preview.matSyp)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">{t('services.totalCost')}</span><span className="font-semibold">{formatUSD(preview.costUsd)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">{t('services.totalCost')}</span><span className="font-semibold">{formatSYP(preview.costSyp)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">{t('services.margin')}</span><span className={`font-semibold ${preview.marginUsd < 0 ? 'text-destructive' : 'text-emerald-600'}`}>{formatUSD(preview.marginUsd)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">{t('services.margin')}</span><span className={`font-semibold ${preview.marginSyp < 0 ? 'text-destructive' : 'text-emerald-600'}`}>{formatSYP(preview.marginSyp)}</span></div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button type="submit">{editingId ? t('services.saveTreatment') : t('services.addTreatment')}</Button>
                {editingId ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    {t('services.cancelEdit')}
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
                <CardTitle>{t('services.treatmentLibrary')}</CardTitle>
                <CardDescription>{t('services.treatmentLibraryDesc')}</CardDescription>
              </div>
              <div className="relative min-w-[220px]">
                <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" />
                <Input className="ps-9" placeholder={t('services.searchTreatment')} value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!filtered.length ? (
              <EmptyState icon={Sparkles} title={t('services.noTreatments')} description={t('services.noTreatmentsDesc')} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('services.colTreatment')}</TableHead>
                    <TableHead>{t('services.colCost')}</TableHead>
                    <TableHead>{t('services.colSelling')}</TableHead>
                    <TableHead>{t('services.colMargin')}</TableHead>
                    <TableHead className="text-end">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((service) => {
                    const negative = Number(service.margin_usd) < 0 || Number(service.margin_syp) < 0
                    return (
                      <TableRow key={service.id}>
                        <TableCell className="font-semibold text-foreground">{service.name}</TableCell>
                        <TableCell className="text-sm">
                          <div>{formatUSD(service.total_cost_usd)}</div>
                          <div className="text-muted-foreground">{formatSYP(service.total_cost_syp)}</div>
                        </TableCell>
                        <TableCell className="text-sm">
                          <div>{formatUSD(service.selling_price_usd)}</div>
                          <div className="text-muted-foreground">{formatSYP(service.selling_price_syp)}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={negative ? 'destructive' : 'success'}>
                            {negative ? <AlertTriangle className="h-3.5 w-3.5" /> : null}
                            {formatUSD(service.margin_usd)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-end">
                          <Button variant="ghost" size="sm" onClick={() => startEdit(service)}>
                            <Pencil className="h-4 w-4" />
                            {t('common.edit')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
