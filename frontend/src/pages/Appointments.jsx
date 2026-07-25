import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, Check, MessageCircle, X } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { AppointmentStatusBadge } from '@/components/status-badge.jsx'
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
import { formatTime } from '@/lib/format.js'

const empty = { patient: '', doctor: '', service: '', scheduled_at: '', notes: '' }

function AppointmentsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-12 w-72 max-w-full" />
        <Skeleton className="h-5 w-[34rem] max-w-full" />
      </div>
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
  const [appointments, setAppointments] = useState([])
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [services, setServices] = useState([])
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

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
  }, [date])

  useEffect(() => {
    Promise.all([api.get('patients/'), api.get('doctors/'), api.get('services/')])
      .then(([patientsResponse, doctorsResponse, servicesResponse]) => {
        setPatients(patientsResponse.data)
        setDoctors(doctorsResponse.data)
        setServices(servicesResponse.data)
      })
      .catch((err) => setError(errorText(err)))
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post('appointments/', { ...form, service: form.service || null })
      setForm(empty)
      load()
      toast.success('Appointment booked.')
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function setStatus(appointment, status) {
    const toastId = toast.loading(`Updating appointment #${appointment.id}...`)
    try {
      await api.put(`appointments/${appointment.id}/`, { status })
      load()
      toast.success(`Appointment marked ${status.toLowerCase()}.`, { id: toastId })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  async function remind(appointment) {
    const toastId = toast.loading('Sending WhatsApp reminder...')
    try {
      await api.post('whatsapp/send/', {
        message_type: 'REMINDER',
        patient_id: appointment.patient,
        when: new Date(appointment.scheduled_at).toLocaleString(),
        service_name: appointment.service_name,
      })
      toast.success(`Reminder sent to ${appointment.patient_name}.`, { id: toastId })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  const scheduledCount = useMemo(
    () => appointments.filter((appointment) => appointment.status === 'SCHEDULED').length,
    [appointments],
  )
  const completedCount = useMemo(
    () => appointments.filter((appointment) => appointment.status === 'COMPLETED').length,
    [appointments],
  )

  if (loading && !appointments.length) {
    return <AppointmentsSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Appointments"
        title="Front-desk schedule"
        description="Book services, send reminders, and keep receptionist and admin staff aligned on the day’s patient flow."
        actions={
          <FormField label="Schedule date" className="w-full sm:w-52">
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </FormField>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Appointment issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label="Booked for day" value={appointments.length} note="All appointments currently loaded for the selected date." />
        <SummaryCard label="Still scheduled" value={scheduledCount} note="Patients still expected to arrive." />
        <SummaryCard label="Completed" value={completedCount} note="Appointments already closed out by the clinic." />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>Book appointment</CardTitle>
            <CardDescription>Capture patient, clinician, optional treatment, and a clear arrival time for the selected day.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label="Patient" required>
                <Select value={form.patient} onValueChange={(value) => setForm({ ...form, patient: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose patient" />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((patient) => (
                      <SelectItem key={patient.id} value={String(patient.id)}>
                        {patient.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Doctor" required>
                <Select value={form.doctor} onValueChange={(value) => setForm({ ...form, doctor: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose doctor" />
                  </SelectTrigger>
                  <SelectContent>
                    {doctors.map((doctor) => (
                      <SelectItem key={doctor.id} value={String(doctor.id)}>
                        {doctor.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Treatment">
                <Select value={form.service} onValueChange={(value) => setForm({ ...form, service: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Optional treatment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No linked treatment</SelectItem>
                    {services.map((service) => (
                      <SelectItem key={service.id} value={String(service.id)}>
                        {service.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Date and time" required>
                <Input
                  type="datetime-local"
                  value={form.scheduled_at}
                  onChange={(event) => setForm({ ...form, scheduled_at: event.target.value })}
                  required
                />
              </FormField>

              <FormField label="Notes">
                <Input value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
              </FormField>

              <Button type="submit">Book appointment</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily appointment list</CardTitle>
            <CardDescription>Send WhatsApp reminders, or close and cancel appointments without leaving the schedule.</CardDescription>
          </CardHeader>
          <CardContent>
            {!appointments.length ? (
              <EmptyState
                icon={CalendarClock}
                title="No appointments for this day"
                description="The receptionist can start the day clean or book a new visit from the form."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead>Doctor</TableHead>
                    <TableHead>Treatment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {appointments.map((appointment) => (
                    <TableRow key={appointment.id}>
                      <TableCell className="font-semibold">{formatTime(appointment.scheduled_at)}</TableCell>
                      <TableCell>{appointment.patient_name}</TableCell>
                      <TableCell>{appointment.doctor_name}</TableCell>
                      <TableCell>{appointment.service_name || 'Consultation'}</TableCell>
                      <TableCell>
                        <AppointmentStatusBadge status={appointment.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => remind(appointment)}>
                            <MessageCircle className="h-4 w-4" />
                            Remind
                          </Button>
                          {appointment.status === 'SCHEDULED' ? (
                            <>
                              <Button variant="ghost" size="sm" onClick={() => setStatus(appointment, 'COMPLETED')}>
                                <Check className="h-4 w-4" />
                                Complete
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setStatus(appointment, 'CANCELLED')}>
                                <X className="h-4 w-4" />
                                Cancel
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
