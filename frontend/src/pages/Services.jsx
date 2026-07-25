import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import api, { errorText } from '../api.js'
import CurrencyPair from '@/components/currency-pair.jsx'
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

const empty = { name: '', base_price_usd: '0', base_price_syp: '0', service_materials: [] }

function ServicesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-5 w-[34rem] max-w-full" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Skeleton className="h-[34rem] rounded-[1.75rem]" />
        <Skeleton className="h-[34rem] rounded-[1.75rem]" />
      </div>
    </div>
  )
}

export default function Services() {
  const [services, setServices] = useState([])
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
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

  async function submit(event) {
    event.preventDefault()
    setError('')
    const payload = {
      ...form,
      service_materials: form.service_materials
        .filter((material) => material.inventory_item)
        .map((material) => ({
          inventory_item: Number(material.inventory_item),
          quantity_used: material.quantity_used,
        })),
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
      base_price_usd: service.base_price_usd,
      base_price_syp: service.base_price_syp,
      service_materials: service.service_materials.map((material) => ({
        inventory_item: String(material.inventory_item),
        quantity_used: String(material.quantity_used),
      })),
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(empty)
  }

  const lowStockMaterialIds = useMemo(
    () => new Set(items.filter((item) => item.is_low_stock).map((item) => item.id)),
    [items],
  )

  if (loading && !services.length) {
    return <ServicesSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Treatments"
        title="Services and materials"
        description="Define clinic treatments with list prices in both ledgers and the stock items each treatment consumes by default."
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Service configuration issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Alert variant="info">
        <AlertTitle>Inventory-linked treatments</AlertTitle>
        <AlertDescription>
          Every linked material feeds stock deduction during checkout, so this screen directly affects low-stock visibility and profit-based doctor commission math.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? 'Edit treatment' : 'Create treatment'}</CardTitle>
            <CardDescription>Define dual-currency pricing and default inventory consumption for each treatment line.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label="Treatment name" required>
                <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Base price USD">
                  <Input
                    type="number"
                    step="0.01"
                    value={form.base_price_usd}
                    onChange={(event) => setForm({ ...form, base_price_usd: event.target.value })}
                  />
                </FormField>
                <FormField label="Base price SYP">
                  <Input
                    type="number"
                    step="0.01"
                    value={form.base_price_syp}
                    onChange={(event) => setForm({ ...form, base_price_syp: event.target.value })}
                  />
                </FormField>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Default materials</p>
                    <p className="text-xs text-muted-foreground">These quantities are consumed automatically during checkout.</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setForm({
                        ...form,
                        service_materials: [...form.service_materials, { inventory_item: '', quantity_used: '1' }],
                      })
                    }
                  >
                    <Plus className="h-4 w-4" />
                    Add material
                  </Button>
                </div>

                {!form.service_materials.length ? (
                  <EmptyState
                    icon={Sparkles}
                    title="No linked materials yet"
                    description="Add inventory items when a treatment consumes stock automatically."
                  />
                ) : (
                  form.service_materials.map((material, index) => {
                    const linkedItem = items.find((item) => item.id === Number(material.inventory_item))
                    const isLowStock = linkedItem ? lowStockMaterialIds.has(linkedItem.id) : false
                    return (
                      <div key={index} className="rounded-[1.5rem] border border-border/70 bg-white/70 p-4">
                        <div className="grid gap-3 md:grid-cols-[1fr,160px,auto]">
                          <FormField label="Inventory item">
                            <Select
                              value={material.inventory_item}
                              onValueChange={(value) =>
                                setForm({
                                  ...form,
                                  service_materials: form.service_materials.map((entry, entryIndex) =>
                                    entryIndex === index ? { ...entry, inventory_item: value } : entry,
                                  ),
                                })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Choose stock item" />
                              </SelectTrigger>
                              <SelectContent>
                                {items.map((item) => (
                                  <SelectItem key={item.id} value={String(item.id)}>
                                    {item.name} ({item.unit.toLowerCase()})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormField>

                          <FormField label="Quantity used">
                            <Input
                              type="number"
                              step="0.01"
                              value={material.quantity_used}
                              onChange={(event) =>
                                setForm({
                                  ...form,
                                  service_materials: form.service_materials.map((entry, entryIndex) =>
                                    entryIndex === index ? { ...entry, quantity_used: event.target.value } : entry,
                                  ),
                                })
                              }
                            />
                          </FormField>

                          <div className="flex items-end">
                            <Button
                              type="button"
                              variant="ghost"
                              className="w-full"
                              onClick={() =>
                                setForm({
                                  ...form,
                                  service_materials: form.service_materials.filter((_, entryIndex) => entryIndex !== index),
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                              Remove
                            </Button>
                          </div>
                        </div>

                        {isLowStock ? (
                          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-warning">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Low-stock material
                          </div>
                        ) : null}
                      </div>
                    )
                  })
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button type="submit">{editingId ? 'Save treatment' : 'Add treatment'}</Button>
                {editingId ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel edit
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Treatment library</CardTitle>
            <CardDescription>List prices stay split, and material links show where stock pressure could affect service delivery.</CardDescription>
          </CardHeader>
          <CardContent>
            {!services.length ? (
              <EmptyState
                icon={Sparkles}
                title="No treatments defined"
                description="Create the clinic’s first treatment so reception can book and checkout can calculate pricing."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Treatment</TableHead>
                    <TableHead>Pricing</TableHead>
                    <TableHead>Materials</TableHead>
                    <TableHead>Stock risk</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((service) => {
                    const linkedLowStock = service.service_materials.some((material) =>
                      lowStockMaterialIds.has(Number(material.inventory_item)),
                    )
                    return (
                      <TableRow key={service.id} className={linkedLowStock ? 'bg-warning-soft/50' : ''}>
                        <TableCell>
                          <p className="font-semibold text-foreground">{service.name}</p>
                        </TableCell>
                        <TableCell>
                          <CurrencyPair usd={service.base_price_usd} syp={service.base_price_syp} compact className="sm:grid-cols-1" />
                        </TableCell>
                        <TableCell>
                          <div className="space-y-2">
                            {service.service_materials.length ? (
                              service.service_materials.map((material) => (
                                <div key={`${service.id}-${material.inventory_item}`} className="text-sm text-muted-foreground">
                                  {material.quantity_used} × {material.inventory_item_name}
                                </div>
                              ))
                            ) : (
                              <span className="text-muted-foreground">No default materials</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {linkedLowStock ? (
                            <Badge variant="warning">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Low stock linked
                            </Badge>
                          ) : (
                            <Badge variant="success">Healthy</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="sm" onClick={() => startEdit(service)}>
                            <Pencil className="h-4 w-4" />
                            Edit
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
