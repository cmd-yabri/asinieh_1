import { useEffect, useMemo, useState } from 'react'
import {
  FileText,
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
import { formatSYP, formatUSD } from '@/lib/format.js'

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
  const [patients, setPatients] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [sortKey, setSortKey] = useState('name')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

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
      <PageHeader
        eyebrow="Patients"
        title="Patient records"
        description="Modernized profiles with VIP visibility, separated lifetime spend, and clear allergy emphasis for desk and treatment teams."
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Patient data issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.2fr,0.8fr]">
        <Card>
          <CardHeader className="gap-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle>Patient directory</CardTitle>
                <CardDescription>Search by name or phone, then open a profile to review VIP tier and medical notes.</CardDescription>
              </div>
              <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
                <div className="relative min-w-[240px]">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder="Search patient or phone"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <Select value={sortKey} onValueChange={setSortKey}>
                  <SelectTrigger className="w-full sm:w-44">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Sort by name</SelectItem>
                    <SelectItem value="usd">Sort by USD spend</SelectItem>
                    <SelectItem value="syp">Sort by SYP spend</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={() => load(search)}>
                  Search
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!sortedPatients.length ? (
              <EmptyState
                icon={UserRound}
                title="No patients found"
                description="Create the first patient profile or widen the current search."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>VIP tier</TableHead>
                    <TableHead>Lifetime USD</TableHead>
                    <TableHead>Lifetime SYP</TableHead>
                    <TableHead>Allergy notes</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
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
                      <TableCell>{patient.phone}</TableCell>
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
                          <span className="text-muted-foreground">None noted</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(event) => {
                            event.stopPropagation()
                            startEdit(patient)
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                          Edit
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
              <CardTitle>Patient detail</CardTitle>
              <CardDescription>Review lifetime spend, medical history, and treatment warnings before booking or checkout.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!selectedPatient ? (
                <EmptyState
                  icon={FileText}
                  title="Select a patient"
                  description="Choose a patient from the directory to inspect their profile."
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-3xl">{selectedPatient.full_name}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{selectedPatient.phone}</p>
                    </div>
                    <VipTierBadge tier={selectedPatient.vip_tier} />
                  </div>

                  <CurrencyPair usd={selectedPatient.total_paid_usd} syp={selectedPatient.total_paid_syp} />

                  {selectedPatient.allergy_warnings ? (
                    <Alert variant="destructive">
                      <AlertTitle>Allergy warning</AlertTitle>
                      <AlertDescription>{selectedPatient.allergy_warnings}</AlertDescription>
                    </Alert>
                  ) : null}

                  <Separator />

                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                        <WalletCards className="h-4 w-4" />
                        Medical history
                      </p>
                      <p className="text-sm leading-6 text-foreground">
                        {selectedPatient.medical_history || 'No medical history has been recorded for this patient yet.'}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{editingId ? 'Edit patient' : 'Create patient'}</CardTitle>
              <CardDescription>Use the same record form for first-time intake and quick administrative updates.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={submit}>
                <FormField label="Full name" required>
                  <Input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} required />
                </FormField>

                <FormField label="Phone" required hint="Keep the country code so WhatsApp reminders stay consistent.">
                  <Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required />
                </FormField>

                <FormField label="Medical history">
                  <Textarea
                    rows={4}
                    value={form.medical_history}
                    onChange={(event) => setForm({ ...form, medical_history: event.target.value })}
                  />
                </FormField>

                <FormField label="Allergy warnings" hint="This displays prominently on booking and checkout screens.">
                  <Textarea
                    rows={3}
                    value={form.allergy_warnings}
                    onChange={(event) => setForm({ ...form, allergy_warnings: event.target.value })}
                  />
                </FormField>

                <div className="flex flex-wrap gap-3">
                  <Button type="submit">{editingId ? 'Save patient' : 'Add patient'}</Button>
                  {editingId ? (
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel edit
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
