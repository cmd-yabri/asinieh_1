import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { FolderPlus, Pencil, Plus, Search, Trash2, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import CaseEditDialog from '@/components/case-edit-dialog.jsx'
import CurrencyPair from '@/components/currency-pair.jsx'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import RecordPaymentDialog from '@/components/record-payment-dialog.jsx'
import { PaymentStatusBadge } from '@/components/status-badge.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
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
import { Textarea } from '@/components/ui/textarea.jsx'
import { formatPhone, formatSYP, formatUSD } from '@/lib/format.js'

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

const emptyForm = () => ({
  patient_id: '',
  doctor_id: '',
  title: '',
  currency: 'USD',
  discount: '0',
  notes: '',
  items: [{ service_id: '', quantity: '1' }],
})

export default function Cases() {
  const { t } = useTranslation()
  const [cases, setCases] = useState([])
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [services, setServices] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [payFilter, setPayFilter] = useState('ALL')
  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [payTarget, setPayTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)

  function loadCases() {
    const params = {}
    if (search) params.search = search
    if (statusFilter !== 'ALL') params.status = statusFilter
    return api.get('cases/', { params }).then((res) => setCases(res.data))
  }

  useEffect(() => {
    Promise.all([
      loadCases(),
      api.get('patients/').then((r) => setPatients(r.data)),
      api.get('doctors/').then((r) => setDoctors(r.data)),
      api.get('services/').then((r) => setServices(r.data)),
    ])
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    loadCases().catch((err) => setError(errorText(err)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter])

  const visibleCases = useMemo(() => {
    if (payFilter === 'ALL') return cases
    if (payFilter === 'OUTSTANDING') return cases.filter((c) => Number(c.balance_usd) > 0 || Number(c.balance_syp) > 0)
    return cases.filter((c) => c.payment_status === payFilter)
  }, [cases, payFilter])

  const outstandingUsd = useMemo(() => cases.reduce((s, c) => s + Number(c.balance_usd || 0), 0), [cases])
  const outstandingSyp = useMemo(() => cases.reduce((s, c) => s + Number(c.balance_syp || 0), 0), [cases])

  const suggested = useMemo(() => {
    let usd = 0
    let syp = 0
    for (const line of form.items) {
      const svc = services.find((s) => s.id === Number(line.service_id))
      if (svc) {
        usd += Number(svc.selling_price_usd) * Number(line.quantity || 0)
        syp += Number(svc.selling_price_syp) * Number(line.quantity || 0)
      }
    }
    return { usd, syp }
  }, [form.items, services])

  const selectedPatient = patients.find((p) => p.id === Number(form.patient_id))

  async function submit(event) {
    event.preventDefault()
    setError('')
    const usdCase = form.currency === 'USD'
    try {
      const { data } = await api.post('cases/', {
        patient_id: Number(form.patient_id),
        doctor_id: form.doctor_id ? Number(form.doctor_id) : null,
        title: form.title,
        items: form.items
          .filter((l) => l.service_id)
          .map((l) => ({ service_id: Number(l.service_id), quantity: Number(l.quantity) })),
        total_usd: usdCase ? suggested.usd : 0,
        total_syp: usdCase ? 0 : suggested.syp,
        discount_usd: usdCase ? form.discount || '0' : '0',
        discount_syp: usdCase ? '0' : form.discount || '0',
        notes: form.notes,
      })
      toast.success(t('cases.caseOpened', { id: data.id, name: data.patient_name }))
      setForm(emptyForm())
      setShowForm(false)
      loadCases()
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function cancelCase(caseItem) {
    if (!window.confirm(t('cases.confirmCancel', { title: caseItem.title }))) return
    try {
      await api.delete(`cases/${caseItem.id}/`)
      toast.success(t('cases.caseCancelled'))
      loadCases()
    } catch (err) {
      toast.error(errorText(err))
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full rounded-[1.75rem]" />
        <Skeleton className="h-[32rem] w-full rounded-[1.75rem]" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('cases.eyebrow')}
        title={t('cases.title')}
        description={t('cases.description')}
        actions={
          <Button onClick={() => setShowForm((v) => !v)}>
            <FolderPlus className="h-4 w-4" />
            {showForm ? t('cases.closeForm') : t('cases.newCase')}
          </Button>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('cases.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label={t('cases.casesLabel')} value={cases.length} note={t('cases.casesNote')} />
        <SummaryCard label={t('cases.outstandingUsd')} value={formatUSD(outstandingUsd)} note={t('cases.outstandingNote')} />
        <SummaryCard label={t('cases.outstandingSyp')} value={formatSYP(outstandingSyp)} note={t('cases.outstandingNote')} />
      </div>

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>{t('cases.openNewCase')}</CardTitle>
            <CardDescription>{t('cases.openNewCaseDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <div className="grid gap-4 lg:grid-cols-3">
                <FormField label={t('cases.patient')} required>
                  <Select value={form.patient_id} onValueChange={(v) => setForm({ ...form, patient_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('cases.choosePatient')} />
                    </SelectTrigger>
                    <SelectContent>
                      {patients.map((p) => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.full_name} ({formatPhone(p.phone)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label={t('cases.doctor')}>
                  <Select value={form.doctor_id} onValueChange={(v) => setForm({ ...form, doctor_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('cases.chooseDoctor')} />
                    </SelectTrigger>
                    <SelectContent>
                      {doctors.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label={t('cases.caseName')} hint={t('cases.caseNameHint')}>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t('cases.caseNamePlaceholder')} />
                </FormField>
              </div>

              {selectedPatient?.allergy_warnings ? (
                <Alert variant="destructive">
                  <AlertTitle>{t('cases.allergyWarning')}</AlertTitle>
                  <AlertDescription>{selectedPatient.allergy_warnings}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-foreground">{t('cases.treatments')}</p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setForm({ ...form, items: [...form.items, { service_id: '', quantity: '1' }] })}
                  >
                    <Plus className="h-4 w-4" />
                    {t('cases.addTreatment')}
                  </Button>
                </div>
                {form.items.map((line, index) => (
                  <div key={index} className="grid gap-3 rounded-[1.5rem] border border-border/70 bg-white/70 p-4 md:grid-cols-[1fr,140px,auto]">
                    <FormField label={t('cases.treatment')}>
                      <Select
                        value={line.service_id}
                        onValueChange={(v) =>
                          setForm({
                            ...form,
                            items: form.items.map((l, i) => (i === index ? { ...l, service_id: v } : l)),
                          })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={t('cases.selectTreatment')} />
                        </SelectTrigger>
                        <SelectContent>
                          {services.map((s) => (
                            <SelectItem key={s.id} value={String(s.id)}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField label={t('cases.qty')}>
                      <Input
                        type="number"
                        min="1"
                        value={line.quantity}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            items: form.items.map((l, i) => (i === index ? { ...l, quantity: e.target.value } : l)),
                          })
                        }
                      />
                    </FormField>
                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-full"
                        disabled={form.items.length === 1}
                        onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== index) })}
                      >
                        <Trash2 className="h-4 w-4" />
                        {t('cases.remove')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <FormField label={t('cases.billInCurrency')} hint={t('cases.billInCurrencyHint')}>
                  <Select value={form.currency} onValueChange={(v) => setForm({ ...form, currency: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD</SelectItem>
                      <SelectItem value="SYP">SYP</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label={t('cases.discount', { currency: form.currency })} hint={t('cases.discountHint')}>
                  <Input type="number" step="0.01" min="0" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
                </FormField>
                <FormField label={t('cases.agreedPrice')}>
                  <div className="rounded-2xl border border-border/70 bg-white/80 px-4 py-3 text-sm">
                    <span className="font-semibold text-foreground">
                      {form.currency === 'USD' ? formatUSD(Math.max(suggested.usd - Number(form.discount || 0), 0)) : formatSYP(Math.max(suggested.syp - Number(form.discount || 0), 0))}
                    </span>
                    <span className="ms-2 text-muted-foreground">{t('cases.afterDiscount')}</span>
                  </div>
                </FormField>
              </div>

              <FormField label={t('common.notes')}>
                <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </FormField>

              <Button type="submit">{t('cases.openCase')}</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <CardTitle>{t('cases.caseLedger')}</CardTitle>
              <CardDescription>{t('cases.caseLedgerDesc')}</CardDescription>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-[220px]">
                <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="ps-9"
                  placeholder={t('cases.searchPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadCases()}
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t('cases.allStatuses')}</SelectItem>
                  <SelectItem value="OPEN">{t('domain.caseStatus.OPEN')}</SelectItem>
                  <SelectItem value="CLOSED">{t('domain.caseStatus.CLOSED')}</SelectItem>
                  <SelectItem value="CANCELLED">{t('domain.caseStatus.CANCELLED')}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={payFilter} onValueChange={setPayFilter}>
                <SelectTrigger className="w-full sm:w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t('cases.allPayments')}</SelectItem>
                  <SelectItem value="OUTSTANDING">{t('cases.outstandingFilter')}</SelectItem>
                  <SelectItem value="PAID">{t('domain.paymentStatus.PAID')}</SelectItem>
                  <SelectItem value="PARTIAL">{t('domain.paymentStatus.PARTIAL')}</SelectItem>
                  <SelectItem value="UNPAID">{t('domain.paymentStatus.UNPAID')}</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={loadCases}>
                {t('common.search')}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!visibleCases.length ? (
            <EmptyState icon={FolderPlus} title={t('cases.noCasesFound')} description={t('cases.noCasesFoundDesc')} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('cases.colId')}</TableHead>
                  <TableHead>{t('cases.colPatient')}</TableHead>
                  <TableHead>{t('cases.colCase')}</TableHead>
                  <TableHead>{t('cases.colDoctor')}</TableHead>
                  <TableHead>{t('cases.colCharged')}</TableHead>
                  <TableHead>{t('cases.colBalance')}</TableHead>
                  <TableHead>{t('cases.colPayment')}</TableHead>
                  <TableHead className="text-end">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleCases.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-semibold">{c.id}</TableCell>
                    <TableCell>{c.patient_name}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{c.title}</TableCell>
                    <TableCell>{c.doctor_name || '—'}</TableCell>
                    <TableCell>
                      <CurrencyPair usd={c.net_total_usd} syp={c.net_total_syp} compact className="sm:grid-cols-1" />
                    </TableCell>
                    <TableCell>
                      {Number(c.balance_usd) > 0 || Number(c.balance_syp) > 0 ? (
                        <CurrencyPair usd={c.balance_usd} syp={c.balance_syp} compact className="sm:grid-cols-1" />
                      ) : (
                        <span className="text-sm text-muted-foreground">{t('cases.settled')}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={c.payment_status} />
                    </TableCell>
                    <TableCell className="text-end">
                      <div className="flex flex-wrap justify-end gap-2">
                        {(Number(c.balance_usd) > 0 || Number(c.balance_syp) > 0) && c.status !== 'CANCELLED' ? (
                          <Button variant="outline" size="sm" onClick={() => setPayTarget(c)}>
                            <Wallet className="h-4 w-4" />
                            {t('cases.pay')}
                          </Button>
                        ) : null}
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/cases/${c.id}`}>{t('cases.open')}</Link>
                        </Button>
                        {c.status !== 'CANCELLED' ? (
                          <Button variant="ghost" size="sm" onClick={() => setEditTarget(c)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        ) : null}
                        {c.status !== 'CANCELLED' ? (
                          <Button variant="ghost" size="sm" onClick={() => cancelCase(c)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <RecordPaymentDialog
        caseItem={payTarget}
        open={Boolean(payTarget)}
        onOpenChange={(open) => !open && setPayTarget(null)}
        onSaved={() => loadCases()}
      />
      <CaseEditDialog
        caseItem={editTarget}
        doctors={doctors}
        open={Boolean(editTarget)}
        onOpenChange={(open) => !open && setEditTarget(null)}
        onSaved={() => loadCases()}
      />
    </div>
  )
}
