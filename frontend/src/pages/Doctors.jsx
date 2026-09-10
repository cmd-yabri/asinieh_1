import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { HandCoins, Pencil, Search, Stethoscope, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx'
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

const empty = { name: '', commission_percent: '0', is_active: 'true' }
const today = () => new Date().toISOString().slice(0, 10)

export default function Doctors() {
  const { t } = useTranslation()
  const [doctors, setDoctors] = useState([])
  const [payouts, setPayouts] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [payTarget, setPayTarget] = useState(null)
  const [payUsd, setPayUsd] = useState('0')
  const [paySyp, setPaySyp] = useState('0')
  const [payOn, setPayOn] = useState(today)
  const [saving, setSaving] = useState(false)

  function load() {
    setLoading(true)
    setError('')
    Promise.all([api.get('doctors/', { params: { all: 1 } }), api.get('doctors/payouts/')])
      .then(([d, p]) => {
        setDoctors(d.data)
        setPayouts(p.data)
      })
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const payoutFor = (id) => payouts.find((p) => p.doctor_id === id)

  async function submit(event) {
    event.preventDefault()
    setError('')
    const payload = {
      name: form.name,
      commission_percent: form.commission_percent || '0',
      is_active: form.is_active === 'true',
    }
    try {
      if (editingId) {
        await api.put(`doctors/${editingId}/`, payload)
        toast.success(t('doctors.doctorUpdated'))
      } else {
        await api.post('doctors/', payload)
        toast.success(t('doctors.doctorAdded'))
      }
      setForm(empty)
      setEditingId(null)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  function startEdit(doctor) {
    setEditingId(doctor.id)
    setForm({
      name: doctor.name,
      commission_percent: String(doctor.commission_percent),
      is_active: doctor.is_active ? 'true' : 'false',
    })
  }

  function openPay(doctor) {
    const p = payoutFor(doctor.id)
    setPayTarget(doctor)
    setPayUsd(String(p?.owed_usd || '0'))
    setPaySyp(String(p?.owed_syp || '0'))
    setPayOn(today())
  }

  async function payDoctor(event) {
    event.preventDefault()
    setSaving(true)
    try {
      await api.post(`doctors/${payTarget.id}/pay/`, { amount_usd: payUsd || '0', amount_syp: paySyp || '0', paid_on: payOn })
      toast.success(t('doctors.paidRecorded', { name: payTarget.name }))
      setPayTarget(null)
      load()
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  const filtered = doctors.filter((d) => d.name.toLowerCase().includes(search.toLowerCase()))

  if (loading && !doctors.length) {
    return <Skeleton className="h-[30rem] w-full rounded-[1.75rem]" />
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('doctors.eyebrow')} title={t('doctors.title')} description={t('doctors.description')} />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('doctors.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.8fr,1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? t('doctors.editDoctor') : t('doctors.addDoctor')}</CardTitle>
            <CardDescription>{t('doctors.formDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label={t('doctors.name')} required>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </FormField>
              <FormField label={t('doctors.commissionPercent')} hint={t('doctors.commissionHint')}>
                <Input type="number" step="0.01" min="0" max="100" value={form.commission_percent} onChange={(e) => setForm({ ...form, commission_percent: e.target.value })} />
              </FormField>
              <FormField label={t('doctors.status')}>
                <Select value={form.is_active} onValueChange={(v) => setForm({ ...form, is_active: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">{t('doctors.active')}</SelectItem>
                    <SelectItem value="false">{t('doctors.inactive')}</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              <div className="flex flex-wrap gap-3">
                <Button type="submit">
                  {editingId ? t('doctors.saveDoctor') : (<><UserPlus className="h-4 w-4" />{t('doctors.addDoctor')}</>)}
                </Button>
                {editingId ? (
                  <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(empty) }}>
                    {t('doctors.cancel')}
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
                <CardTitle>{t('doctors.cliniciansOwed')}</CardTitle>
                <CardDescription>{t('doctors.cliniciansOwedDesc')}</CardDescription>
              </div>
              <div className="relative min-w-[200px]">
                <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" />
                <Input className="ps-9" placeholder={t('doctors.searchDoctor')} value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!filtered.length ? (
              <EmptyState icon={Stethoscope} title={t('doctors.noDoctors')} description={t('doctors.noDoctorsDesc')} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('doctors.colDoctor')}</TableHead>
                    <TableHead>{t('doctors.colComm')}</TableHead>
                    <TableHead>{t('doctors.colOwed')}</TableHead>
                    <TableHead>{t('doctors.colStatus')}</TableHead>
                    <TableHead className="text-end">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((doctor) => {
                    const p = payoutFor(doctor.id)
                    const owed = p && (Number(p.owed_usd) > 0 || Number(p.owed_syp) > 0)
                    return (
                      <TableRow key={doctor.id}>
                        <TableCell className="font-semibold text-foreground">{doctor.name}</TableCell>
                        <TableCell>{Number(doctor.commission_percent)}%</TableCell>
                        <TableCell className="text-sm">
                          {p ? (
                            <>
                              <div>{formatUSD(p.owed_usd)}</div>
                              <div className="text-muted-foreground">{formatSYP(p.owed_syp)}</div>
                            </>
                          ) : '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant={doctor.is_active ? 'success' : 'outline'}>{doctor.is_active ? t('doctors.active') : t('doctors.inactive')}</Badge>
                        </TableCell>
                        <TableCell className="text-end">
                          <div className="flex flex-wrap justify-end gap-2">
                            {owed ? (
                              <Button variant="outline" size="sm" onClick={() => openPay(doctor)}>
                                <HandCoins className="h-4 w-4" />
                                {t('doctors.pay')}
                              </Button>
                            ) : null}
                            <Button variant="ghost" size="sm" onClick={() => startEdit(doctor)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </div>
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

      <Dialog open={Boolean(payTarget)} onOpenChange={(open) => !open && setPayTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('doctors.payDoctor', { name: payTarget?.name })}</DialogTitle>
            <DialogDescription>{t('doctors.payDoctorDesc')}</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={payDoctor}>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={t('doctors.amountUsd')}>
                <Input type="number" step="0.01" min="0" value={payUsd} onChange={(e) => setPayUsd(e.target.value)} />
              </FormField>
              <FormField label={t('doctors.amountSyp')}>
                <Input type="number" step="0.01" min="0" value={paySyp} onChange={(e) => setPaySyp(e.target.value)} />
              </FormField>
            </div>
            <FormField label={t('doctors.paidOn')} required>
              <Input type="date" value={payOn} onChange={(e) => setPayOn(e.target.value)} required />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>{t('doctors.cancel')}</Button>
              <Button type="submit" disabled={saving}>{saving ? t('doctors.saving') : t('doctors.payDoctorSubmit')}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
