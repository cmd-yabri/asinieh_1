import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Bell, BellRing, CalendarClock, Check, MessageCircle, Search, Wallet, X } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { AppointmentStatusBadge, PaymentStatusBadge } from '@/components/status-badge.jsx'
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
import { formatDateTime, formatTime } from '@/lib/format.js'

const empty = { patient: '', doctor: '', case: '', scheduled_at: '', notes: '' }

function AppointmentsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-20 w-full rounded-[1.75rem]" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-[1.75rem]" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Skeleton className="h-[31rem] rounded-[1.75rem]" />
        <Skeleton className="h-[31rem] rounded-[1.75rem]" />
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

export default function Appointments() {
  const { t } = useTranslation()
  const [appointments, setAppointments] = useState([])
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [cases, setCases] = useState([])
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  function load() {
    setLoading(true)
    setError('')
    api
      .get('appointments/', { params: { date } })
      .then((response) => setAppointments(response.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  useEffect(() => {
    Promise.all([api.get('patients/'), api.get('doctors/'), api.get('cases/')])
      .then(([p, d, c]) => {
        setPatients(p.data)
        setDoctors(d.data)
        setCases(c.data)
      })
      .catch((err) => setError(errorText(err)))
  }, [])

  // When a patient is picked, only offer their open cases to link.
  const patientCases = useMemo(
    () => cases.filter((c) => String(c.patient) === String(form.patient) && c.status === 'OPEN'),
    [cases, form.patient],
  )

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post('appointments/', {
        patient: Number(form.patient),
        doctor: Number(form.doctor),
        case: form.case ? Number(form.case) : null,
        scheduled_at: form.scheduled_at,
        notes: form.notes,
      })
      setForm(empty)
      load()
      toast.success(t('appointments.appointmentBooked'))
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function setStatus(appointment, status) {
    const toastId = toast.loading(t('appointments.updatingAppointment', { id: appointment.id }))
    try {
      await api.put(`appointments/${appointment.id}/`, { status })
      load()
      toast.success(t('appointments.markedStatus', { status: t(`domain.appointmentStatus.${status}`) }), { id: toastId })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  async function remind(appointment) {
    const toastId = toast.loading(t('appointments.sendingReminder'))
    try {
      const { data } = await api.post('whatsapp/send/', {
        message_type: 'REMINDER',
        patient_id: appointment.patient,
        when: formatDateTime(appointment.scheduled_at),
        service_name: appointment.case_title,
      })
      toast.success(t('appointments.reminderQueuedFor', { name: appointment.patient_name }), {
        id: toastId,
        action: data.wa_me_url
          ? {
              label: t('whatsapp.openInWhatsApp'),
              onClick: () => window.open(data.wa_me_url, '_blank', 'noopener,noreferrer'),
            }
          : undefined,
      })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  function collectPayment(appointment) {
    navigate('/checkout', { state: { patientId: appointment.patient } })
  }

  const visible = useMemo(
    () => appointments.filter((a) => a.patient_name.toLowerCase().includes(search.toLowerCase())),
    [appointments, search],
  )
  const scheduledCount = useMemo(() => appointments.filter((a) => a.status === 'SCHEDULED').length, [appointments])
  const completedCount = useMemo(() => appointments.filter((a) => a.status === 'COMPLETED').length, [appointments])

  if (loading && !appointments.length) {
    return <AppointmentsSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('appointments.eyebrow')}
        title={t('appointments.title')}
        description={t('appointments.description')}
        actions={
          <FormField label={t('appointments.scheduleDate')} className="w-full sm:w-52">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </FormField>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('appointments.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label={t('appointments.bookedForDay')} value={appointments.length} note={t('appointments.bookedForDayNote')} />
        <SummaryCard label={t('appointments.stillScheduled')} value={scheduledCount} note={t('appointments.stillScheduledNote')} />
        <SummaryCard label={t('appointments.completed')} value={completedCount} note={t('appointments.completedNote')} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t('appointments.bookAppointment')}</CardTitle>
            <CardDescription>{t('appointments.bookAppointmentDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label={t('appointments.patient')} required>
                <Select value={form.patient} onValueChange={(v) => setForm({ ...form, patient: v, case: '' })}>
                  <SelectTrigger><SelectValue placeholder={t('appointments.choosePatient')} /></SelectTrigger>
                  <SelectContent>
                    {patients.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>{p.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={t('appointments.doctor')} required>
                <Select value={form.doctor} onValueChange={(v) => setForm({ ...form, doctor: v })}>
                  <SelectTrigger><SelectValue placeholder={t('appointments.chooseDoctor')} /></SelectTrigger>
                  <SelectContent>
                    {doctors.map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={t('appointments.linkToCase')}
                hint={form.patient ? t('appointments.linkToCaseHintOptional') : t('appointments.linkToCaseHintNoPatient')}
              >
                <Select value={form.case} onValueChange={(v) => setForm({ ...form, case: v })} disabled={!form.patient}>
                  <SelectTrigger><SelectValue placeholder={t('appointments.noLinkedCase')} /></SelectTrigger>
                  <SelectContent>
                    {patientCases.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={t('appointments.dateAndTime')} required>
                <Input type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} required />
              </FormField>

              <FormField label={t('common.notes')}>
                <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </FormField>

              <Button type="submit">{t('appointments.bookAppointment')}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>{t('appointments.dailyList')}</CardTitle>
                <CardDescription>{t('appointments.dailyListDesc')}</CardDescription>
              </div>
              <div className="relative min-w-[200px]">
                <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="ps-9"
                  placeholder={t('appointments.searchPatientPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!visible.length ? (
              <EmptyState icon={CalendarClock} title={t('appointments.noAppointments')} description={t('appointments.noAppointmentsDesc')} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('appointments.colTime')}</TableHead>
                    <TableHead>{t('appointments.colPatient')}</TableHead>
                    <TableHead>{t('appointments.colCase')}</TableHead>
                    <TableHead>{t('appointments.colStatus')}</TableHead>
                    <TableHead>{t('appointments.colPayment')}</TableHead>
                    <TableHead>{t('appointments.colReminder')}</TableHead>
                    <TableHead className="text-end">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((appointment) => (
                    <TableRow key={appointment.id}>
                      <TableCell className="font-semibold">{formatTime(appointment.scheduled_at)}</TableCell>
                      <TableCell>{appointment.patient_name}</TableCell>
                      <TableCell className="max-w-[160px] truncate">{appointment.case_title || '—'}</TableCell>
                      <TableCell><AppointmentStatusBadge status={appointment.status} /></TableCell>
                      <TableCell>
                        {appointment.case_payment_status ? (
                          <PaymentStatusBadge status={appointment.case_payment_status} />
                        ) : (
                          <span className="text-xs text-muted-foreground">{t('appointments.noCase')}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {appointment.status !== 'SCHEDULED' ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : appointment.reminder_sent_at ? (
                          <Badge variant="success" className="gap-1.5">
                            <BellRing className="h-3.5 w-3.5" />
                            {t('appointments.reminderSent')}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1.5 text-muted-foreground">
                            <Bell className="h-3.5 w-3.5" />
                            {t('appointments.reminderNotYet')}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="flex flex-wrap justify-end gap-2">
                          {appointment.case_payment_status && appointment.case_payment_status !== 'PAID' ? (
                            <Button variant="outline" size="sm" onClick={() => collectPayment(appointment)}>
                              <Wallet className="h-4 w-4" />
                              {t('appointments.collect')}
                            </Button>
                          ) : null}
                          <Button variant="ghost" size="sm" onClick={() => remind(appointment)}>
                            <MessageCircle className="h-4 w-4" />
                          </Button>
                          {appointment.status === 'SCHEDULED' ? (
                            <>
                              <Button variant="ghost" size="sm" onClick={() => setStatus(appointment, 'COMPLETED')}>
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setStatus(appointment, 'CANCELLED')}>
                                <X className="h-4 w-4" />
                              </Button>
                            </>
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
      </div>
    </div>
  )
}
