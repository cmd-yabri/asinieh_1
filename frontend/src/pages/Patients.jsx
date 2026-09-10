import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  FileText,
  FolderKanban,
  Pencil,
  Search,
  TriangleAlert,
  UserRound,
  WalletCards,
} from 'lucide-react'
import api, { errorText } from '../api.js'
import CurrencyPair from '@/components/currency-pair.jsx'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { PaymentStatusBadge } from '@/components/status-badge.jsx'
import VipTierBadge from '@/components/vip-tier-badge.jsx'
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
import { Separator } from '@/components/ui/separator.jsx'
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

const emptyForm = { full_name: '', phone: '+963', medical_history: '', allergy_warnings: '' }

const sortOptions = {
  name: (a, b) => a.full_name.localeCompare(b.full_name),
  usd: (a, b) => Number(b.total_paid_usd) - Number(a.total_paid_usd),
  syp: (a, b) => Number(b.total_paid_syp) - Number(a.total_paid_syp),
}

function PatientsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-5 w-[36rem] max-w-full" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.2fr,0.8fr]">
        <Skeleton className="h-[36rem] rounded-[1.75rem]" />
        <div className="space-y-4">
          <Skeleton className="h-56 rounded-[1.75rem]" />
          <Skeleton className="h-[28rem] rounded-[1.75rem]" />
        </div>
      </div>
    </div>
  )
}

export default function Patients() {
  const { t } = useTranslation()
  const [patients, setPatients] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [sortKey, setSortKey] = useState('name')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [patientCases, setPatientCases] = useState([])
  const [casesLoading, setCasesLoading] = useState(false)

  function load(q = '') {
    setLoading(true)
    setError('')
    api
      .get('patients/', { params: q ? { search: q } : {} })
      .then((res) => setPatients(res.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (!patients.length) {
      setSelectedId(null)
      return
    }

    if (!patients.some((patient) => patient.id === selectedId)) {
      setSelectedId(patients[0].id)
    }
  }, [patients, selectedId])

  useEffect(() => {
    if (!selectedId) {
      setPatientCases([])
      return
    }
    setCasesLoading(true)
    api
      .get('cases/', { params: { patient: selectedId } })
      .then((res) => setPatientCases(res.data))
      .catch(() => setPatientCases([]))
      .finally(() => setCasesLoading(false))
  }, [selectedId])

  async function submit(event) {
    event.preventDefault()
    setError('')

    try {
      if (editingId) {
        await api.put(`patients/${editingId}/`, form)
      } else {
        await api.post('patients/', form)
      }
      setForm(emptyForm)
      setEditingId(null)
      load(search)
    } catch (err) {
      setError(errorText(err))
    }
  }

  function startEdit(patient) {
    setSelectedId(patient.id)
    setEditingId(patient.id)
    setForm({
      full_name: patient.full_name,
      phone: patient.phone,
      medical_history: patient.medical_history,
      allergy_warnings: patient.allergy_warnings,
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(emptyForm)
  }

  const sortedPatients = useMemo(() => {
    const sorter = sortOptions[sortKey] || sortOptions.name
    return [...patients].sort(sorter)
  }, [patients, sortKey])

  const selectedPatient = patients.find((patient) => patient.id === selectedId)

  if (loading && !patients.length) {
    return <PatientsSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('patients.eyebrow')} title={t('patients.title')} description={t('patients.description')} />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('patients.dataIssue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.2fr,0.8fr]">
        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle>{t('patients.directory')}</CardTitle>
                <CardDescription>{t('patients.directoryDesc')}</CardDescription>
              </div>
              <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
                <div className="relative min-w-[240px]">
                  <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="ps-9"
                    placeholder={t('patients.searchPlaceholder')}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <Select value={sortKey} onValueChange={setSortKey}>
                  <SelectTrigger className="w-full sm:w-44">
                    <SelectValue placeholder={t('patients.sortByName')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">{t('patients.sortByName')}</SelectItem>
                    <SelectItem value="usd">{t('patients.sortByUsd')}</SelectItem>
                    <SelectItem value="syp">{t('patients.sortBySyp')}</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => load(search)}>
                  {t('common.search')}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!sortedPatients.length ? (
              <EmptyState icon={UserRound} title={t('patients.noPatientsFound')} description={t('patients.noPatientsFoundDesc')} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('patients.colPatient')}</TableHead>
                    <TableHead>{t('patients.colPhone')}</TableHead>
                    <TableHead>{t('patients.colVipTier')}</TableHead>
                    <TableHead>{t('patients.colLifetimeUsd')}</TableHead>
                    <TableHead>{t('patients.colLifetimeSyp')}</TableHead>
                    <TableHead>{t('patients.colAllergyNotes')}</TableHead>
                    <TableHead className="text-end">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedPatients.map((patient) => (
                    <TableRow
                      key={patient.id}
                      className={patient.id === selectedId ? 'bg-accent/35' : ''}
                      onClick={() => setSelectedId(patient.id)}
                    >
                      <TableCell className="font-semibold text-foreground">{patient.full_name}</TableCell>
                      <TableCell>{formatPhone(patient.phone)}</TableCell>
                      <TableCell>
                        <VipTierBadge tier={patient.vip_tier} />
                      </TableCell>
                      <TableCell>{formatUSD(patient.total_paid_usd)}</TableCell>
                      <TableCell>{formatSYP(patient.total_paid_syp)}</TableCell>
                      <TableCell>
                        {patient.allergy_warnings ? (
                          <span className="inline-flex items-center gap-2 text-warning">
                            <TriangleAlert className="h-4 w-4" />
                            {patient.allergy_warnings}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{t('patients.noneNoted')}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(event) => {
                            event.stopPropagation()
                            startEdit(patient)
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

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t('patients.detail')}</CardTitle>
              <CardDescription>{t('patients.detailDesc')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!selectedPatient ? (
                <EmptyState icon={FileText} title={t('patients.selectPatient')} description={t('patients.selectPatientDesc')} />
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-3xl">{selectedPatient.full_name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{formatPhone(selectedPatient.phone)}</p>
                    </div>
                    <VipTierBadge tier={selectedPatient.vip_tier} />
                  </div>

                  <CurrencyPair usd={selectedPatient.total_paid_usd} syp={selectedPatient.total_paid_syp} />

                  {selectedPatient.allergy_warnings ? (
                    <Alert variant="destructive">
                      <AlertTitle>{t('patients.allergyWarning')}</AlertTitle>
                      <AlertDescription>{selectedPatient.allergy_warnings}</AlertDescription>
                    </Alert>
                  ) : null}

                  <Separator />

                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                        <WalletCards className="h-4 w-4" />
                        {t('patients.medicalHistory')}
                      </p>
                      <p className="text-sm leading-6 text-foreground">
                        {selectedPatient.medical_history || t('patients.noMedicalHistory')}
                      </p>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      <FolderKanban className="h-4 w-4" />
                      {t('patients.treatmentCases')}
                    </p>
                    {casesLoading ? (
                      <Skeleton className="h-16 w-full rounded-xl" />
                    ) : !patientCases.length ? (
                      <p className="text-sm text-muted-foreground">{t('patients.noTreatmentCases')}</p>
                    ) : (
                      <div className="space-y-2">
                        {patientCases.map((c) => (
                          <Link
                            key={c.id}
                            to={`/cases/${c.id}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-white/70 px-3 py-2 text-sm transition-colors hover:bg-accent/30"
                          >
                            <span className="truncate font-medium text-foreground">{c.title}</span>
                            <PaymentStatusBadge status={c.payment_status} />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{editingId ? t('patients.editPatient') : t('patients.createPatient')}</CardTitle>
              <CardDescription>{t('patients.formDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={submit}>
                <FormField label={t('patients.fullName')} required>
                  <Input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} required />
                </FormField>

                <FormField label={t('patients.phone')} required hint={t('patients.phoneHint')}>
                  <Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required />
                </FormField>

                <FormField label={t('patients.medicalHistory')}>
                  <Textarea
                    rows={4}
                    value={form.medical_history}
                    onChange={(event) => setForm({ ...form, medical_history: event.target.value })}
                  />
                </FormField>

                <FormField label={t('patients.allergyWarnings')} hint={t('patients.allergyHint')}>
                  <Textarea
                    rows={3}
                    value={form.allergy_warnings}
                    onChange={(event) => setForm({ ...form, allergy_warnings: event.target.value })}
                  />
                </FormField>

                <div className="flex flex-wrap gap-3">
                  <Button type="submit">{editingId ? t('patients.savePatient') : t('patients.addPatient')}</Button>
                  {editingId ? (
                    <Button type="button" variant="outline" onClick={resetForm}>
                      {t('patients.cancelEdit')}
                    </Button>
                  ) : null}
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
