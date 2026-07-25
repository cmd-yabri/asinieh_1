import { useEffect, useMemo, useState } from 'react'
import { MessageCircle, Send, Settings2 } from 'lucide-react'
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
import { formatDateTime } from '@/lib/format.js'

function WhatsAppSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-5 w-[36rem] max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-[1.75rem]" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Skeleton className="h-[30rem] rounded-[1.75rem]" />
        <Skeleton className="h-[30rem] rounded-[1.75rem]" />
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

export default function WhatsApp() {
  const [patients, setPatients] = useState([])
  const [logs, setLogs] = useState([])
  const [type, setType] = useState('CARE_PLAN')
  const [patientId, setPatientId] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  function loadLogs() {
    return api.get('whatsapp/logs/').then((response) => setLogs(response.data))
  }

  useEffect(() => {
    Promise.all([api.get('patients/'), loadLogs()])
      .then(([patientsResponse]) => setPatients(patientsResponse.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }, [])

  async function submit(event) {
    event.preventDefault()
    const toastId = toast.loading('Sending WhatsApp message...')
    const payload = { message_type: type, patient_id: Number(patientId) }
    if (type === 'CARE_PLAN') payload.care_plan = text
    else payload.text = text

    try {
      await api.post('whatsapp/send/', payload)
      setText('')
      await loadLogs()
      toast.success('Message sent.', { id: toastId })
    } catch (err) {
      await loadLogs()
      toast.error(errorText(err), { id: toastId })
    }
  }

  const successCount = useMemo(() => logs.filter((log) => log.success).length, [logs])

  if (loading) {
    return <WhatsAppSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="WhatsApp"
        title="WhatsApp and notifications"
        description="Send care plans or custom patient messages, then review delivery history from the local Evolution API setup on the admin workstation."
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Messaging issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label="Messages logged" value={logs.length} note="Recent WhatsApp activity recorded by the backend." />
        <SummaryCard label="Successful sends" value={successCount} note="Messages that returned a successful delivery result." />
        <SummaryCard
          label="Notification mode"
          value="Manual"
          note="Templates and send actions are still controlled locally on the clinic admin PC."
        />
      </div>

      <Alert variant="info">
        <AlertTitle>Notification settings</AlertTitle>
        <AlertDescription>
          This repo currently exposes send actions and message logs, not a persisted notification settings endpoint. The UI keeps that limitation explicit instead of inventing unsupported controls.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>Send message</CardTitle>
            <CardDescription>Choose a patient, select the message type, and send a care plan or custom follow-up from the desk.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label="Message type">
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CARE_PLAN">Post-treatment care plan</SelectItem>
                    <SelectItem value="CUSTOM">Custom message</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Patient" required>
                <Select value={patientId} onValueChange={setPatientId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose patient" />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((patient) => (
                      <SelectItem key={patient.id} value={String(patient.id)}>
                        {patient.full_name} ({patient.phone})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={type === 'CARE_PLAN' ? 'Care plan instructions' : 'Message body'}
                hint="Keep instructions concise and desk-friendly since they are sent directly to the patient."
              >
                <Textarea rows={6} value={text} onChange={(event) => setText(event.target.value)} required />
              </FormField>

              <Button type="submit">
                <Send className="h-4 w-4" />
                Send via WhatsApp
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent message log</CardTitle>
            <CardDescription>Track whether patient reminders and care plans were successfully handed off to the messaging bridge.</CardDescription>
          </CardHeader>
          <CardContent>
            {!logs.length ? (
              <EmptyState
                icon={MessageCircle}
                title="No recent messages"
                description="Send a patient message to start the recent activity log."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>{formatDateTime(log.created_at)}</TableCell>
                      <TableCell>{log.phone}</TableCell>
                      <TableCell>{log.message_type}</TableCell>
                      <TableCell>
                        <Badge variant={log.success ? 'success' : 'destructive'}>
                          {log.success ? 'Delivered' : 'Failed'}
                        </Badge>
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
