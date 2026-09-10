import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ExternalLink,
  Link2,
  MessageCircle,
  QrCode,
  RefreshCw,
  RotateCcw,
  Send,
  Unlink,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import { useAuth } from '../AuthContext.jsx'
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
import { Textarea } from '@/components/ui/textarea.jsx'
import { formatDateTime, formatPhone } from '@/lib/format.js'

const MESSAGE_TYPE_KEYS = {
  CARE_PLAN: 'whatsapp.typeCarePlan',
  CUSTOM: 'whatsapp.typeCustom',
  REMINDER: 'whatsapp.typeReminder',
  INVOICE: 'whatsapp.typeInvoice',
}

// A message's status drives both its badge colour and which actions the
// desk is offered, so the two stay described in one place.
const STATUS_META = {
  QUEUED: { key: 'whatsapp.queued', variant: 'secondary' },
  SENT: { key: 'whatsapp.sentState', variant: 'info' },
  DELIVERED: { key: 'whatsapp.delivered', variant: 'success' },
  READ: { key: 'whatsapp.read', variant: 'success' },
  FAILED: { key: 'whatsapp.failed', variant: 'destructive' },
  CANCELLED: { key: 'whatsapp.cancelled', variant: 'outline' },
}

/** Open a wa.me link in the OS WhatsApp client / WhatsApp Web. */
function openInWhatsApp(url) {
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
}

function WhatsAppSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-12 w-80 max-w-full" />
        <Skeleton className="h-5 w-[36rem] max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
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

function LinkWhatsAppCard({ status, statusLoading, onReload }) {
  const { t } = useTranslation()
  const [phone, setPhone] = useState('')
  const [pairingCode, setPairingCode] = useState('')
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)

  const connected = status?.connected

  // Two linking routes, because WhatsApp intermittently refuses one or the
  // other and being stuck with only the broken one is what made linking
  // feel unreliable.
  async function startLink(usePairingCode) {
    setPairingCode('')
    setQr('')
    setBusy(true)
    const toastId = toast.loading(
      usePairingCode ? t('whatsapp.requestingCode') : t('whatsapp.requestingQr'),
    )
    try {
      const { data } = await api.post('whatsapp/link/', {
        phone: usePairingCode ? phone.trim() : '',
      })
      setPairingCode(data.pairing_code || '')
      setQr(data.qr || '')
      toast.success(data.detail || t('whatsapp.codeRequested'), { id: toastId })
      onReload()
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    } finally {
      setBusy(false)
    }
  }

  async function unlink() {
    if (!window.confirm(t('whatsapp.unlinkConfirm'))) return
    setBusy(true)
    const toastId = toast.loading(t('whatsapp.unlinking'))
    try {
      await api.post('whatsapp/unlink/')
      setPairingCode('')
      setQr('')
      toast.success(t('whatsapp.unlinked'), { id: toastId })
      onReload()
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    } finally {
      setBusy(false)
    }
  }

  const statusLabel = statusLoading
    ? t('whatsapp.linkStatusChecking')
    : status
      ? connected
        ? t('whatsapp.linkStatusConnected')
        : t('whatsapp.linkStatusDisconnected')
      : t('whatsapp.linkStatusUnknown')

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{t('whatsapp.linkTitle')}</CardTitle>
          <CardDescription>{t('whatsapp.linkDesc')}</CardDescription>
        </div>
        <Badge variant={connected ? 'success' : 'destructive'}>{statusLabel}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {status?.detail && !connected ? (
          <p className="text-sm text-muted-foreground">{status.detail}</p>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <FormField label={t('whatsapp.linkPhoneLabel')} hint={t('whatsapp.linkPhoneHint')}>
              <Input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder={t('whatsapp.linkPhonePlaceholder')}
                inputMode="numeric"
                disabled={connected}
              />
            </FormField>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => startLink(true)} disabled={busy || connected || !phone.trim()}>
              <Link2 className="h-4 w-4" />
              {t('whatsapp.requestCode')}
            </Button>
            <Button variant="outline" onClick={() => startLink(false)} disabled={busy || connected}>
              <QrCode className="h-4 w-4" />
              {t('whatsapp.scanQr')}
            </Button>
            <Button variant="outline" onClick={onReload} disabled={statusLoading}>
              <RefreshCw className="h-4 w-4" />
              {t('whatsapp.refreshStatus')}
            </Button>
            {connected ? (
              <Button variant="destructive" onClick={unlink} disabled={busy}>
                <Unlink className="h-4 w-4" />
                {t('whatsapp.unlink')}
              </Button>
            ) : null}
          </div>
        </div>

        {pairingCode ? (
          <Alert variant="info">
            <AlertTitle>
              {t('whatsapp.pairingCodeTitle')}:{' '}
              <span className="font-mono tracking-[0.3em]">{pairingCode}</span>
            </AlertTitle>
            <AlertDescription>
              {t('whatsapp.pairingCodeInstructions')} {t('whatsapp.pairingCodeExpiry')}
            </AlertDescription>
          </Alert>
        ) : null}

        {qr ? (
          <Alert variant="info">
            <AlertTitle>{t('whatsapp.qrTitle')}</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>
                {t('whatsapp.qrInstructions')} {t('whatsapp.qrExpiry')}
              </p>
              <img
                src={qr}
                alt={t('whatsapp.qrTitle')}
                className="h-56 w-56 rounded-xl bg-white p-2"
              />
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  )
}

function SummaryCard({ label, value, note }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </p>
        <p className="mt-3 text-2xl font-semibold">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  )
}

export default function WhatsApp() {
  const { t } = useTranslation()
  const { isAdmin } = useAuth()
  const [patients, setPatients] = useState([])
  const [logs, setLogs] = useState([])
  const [queue, setQueue] = useState(null)
  const [linkStatus, setLinkStatus] = useState(null)
  const [statusLoading, setStatusLoading] = useState(true)
  const [type, setType] = useState('CARE_PLAN')
  const [patientId, setPatientId] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [flushing, setFlushing] = useState(false)

  const loadLogs = useCallback(
    () =>
      Promise.all([api.get('whatsapp/logs/'), api.get('whatsapp/queue/')]).then(
        ([logsResponse, queueResponse]) => {
          setLogs(logsResponse.data)
          setQueue(queueResponse.data)
        },
      ),
    [],
  )

  const loadStatus = useCallback(() => {
    if (!isAdmin) return Promise.resolve()
    setStatusLoading(true)
    return api
      .get('whatsapp/link-status/')
      .then((response) => setLinkStatus(response.data))
      .catch(() => setLinkStatus(null))
      .finally(() => setStatusLoading(false))
  }, [isAdmin])

  useEffect(() => {
    Promise.all([api.get('patients/'), loadLogs(), loadStatus()])
      .then(([patientsResponse]) => setPatients(patientsResponse.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }, [loadLogs, loadStatus])

  // Messages leave the queue in the background, so the page has to poll to
  // stay honest about what has actually been delivered.
  useEffect(() => {
    const timer = setInterval(() => {
      loadLogs().catch(() => {})
    }, 15000)
    return () => clearInterval(timer)
  }, [loadLogs])

  async function submit(event) {
    event.preventDefault()
    const toastId = toast.loading(t('whatsapp.sending'))
    const payload = { message_type: type, patient_id: Number(patientId) }
    if (type === 'CARE_PLAN') payload.care_plan = text
    else payload.text = text

    try {
      const { data } = await api.post('whatsapp/send/', payload)
      setText('')
      await loadLogs()
      // "Queued", not "sent": the gateway has not confirmed anything yet,
      // and claiming delivery here is exactly what used to mislead the desk.
      toast.success(t('whatsapp.messageQueued'), {
        id: toastId,
        action: data.wa_me_url
          ? {
              label: t('whatsapp.openInWhatsApp'),
              onClick: () => openInWhatsApp(data.wa_me_url),
            }
          : undefined,
      })
    } catch (err) {
      await loadLogs()
      toast.error(errorText(err), { id: toastId })
    }
  }

  /** Manual fallback: compose the same message and hand it to WhatsApp. */
  async function sendByHand() {
    if (!patientId) return
    const payload = { message_type: type, patient_id: Number(patientId) }
    if (type === 'CARE_PLAN') payload.care_plan = text
    else payload.text = text

    try {
      const { data } = await api.post('whatsapp/compose/', payload)
      openInWhatsApp(data.wa_me_url)
    } catch (err) {
      toast.error(errorText(err))
    }
  }

  async function flushQueue() {
    setFlushing(true)
    const toastId = toast.loading(t('whatsapp.sendingNow'))
    try {
      const { data } = await api.post('whatsapp/queue/flush/')
      await loadLogs()
      toast.success(t('whatsapp.flushResult', { sent: data.sent, failed: data.failed }), {
        id: toastId,
      })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    } finally {
      setFlushing(false)
    }
  }

  async function retryMessage(id) {
    const toastId = toast.loading(t('whatsapp.retrying'))
    try {
      await api.post(`whatsapp/messages/${id}/retry/`)
      await loadLogs()
      toast.success(t('whatsapp.retried'), { id: toastId })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  const deliveredCount = useMemo(
    () => logs.filter((log) => log.status === 'DELIVERED' || log.status === 'READ').length,
    [logs],
  )

  if (loading) {
    return <WhatsAppSkeleton />
  }

  const gatewayOffline = isAdmin && linkStatus && !linkStatus.connected

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('whatsapp.eyebrow')}
        title={t('whatsapp.title')}
        description={t('whatsapp.description')}
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('whatsapp.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* A dropped session is otherwise invisible until someone opens this
          page and notices reminders stopped going out. */}
      {gatewayOffline ? (
        <Alert variant="destructive">
          <AlertTitle>{t('whatsapp.gatewayOfflineTitle')}</AlertTitle>
          <AlertDescription>{t('whatsapp.gatewayOfflineDesc')}</AlertDescription>
        </Alert>
      ) : null}

      {isAdmin ? (
        <LinkWhatsAppCard
          status={linkStatus}
          statusLoading={statusLoading}
          onReload={loadStatus}
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-4">
        <SummaryCard
          label={t('whatsapp.queued')}
          value={queue?.queued ?? 0}
          note={t('whatsapp.queuedNote')}
        />
        <SummaryCard
          label={t('whatsapp.delivered')}
          value={deliveredCount}
          note={t('whatsapp.deliveredNote')}
        />
        <SummaryCard
          label={t('whatsapp.failed')}
          value={queue?.failed ?? 0}
          note={t('whatsapp.failedNote')}
        />
        <SummaryCard
          label={t('whatsapp.hourlyQuota')}
          value={queue?.hourly_quota_left ?? 0}
          note={t('whatsapp.hourlyQuotaNote')}
        />
      </div>

      {queue && !queue.within_send_window ? (
        <Alert variant="info">
          <AlertTitle>{t('whatsapp.queueTitle')}</AlertTitle>
          <AlertDescription>{t('whatsapp.outsideWindow')}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t('whatsapp.sendMessage')}</CardTitle>
            <CardDescription>{t('whatsapp.sendMessageDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label={t('whatsapp.messageType')}>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CARE_PLAN">{t('whatsapp.carePlanType')}</SelectItem>
                    <SelectItem value="CUSTOM">{t('whatsapp.customType')}</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label={t('whatsapp.patient')} required>
                <Select value={patientId} onValueChange={setPatientId}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('whatsapp.choosePatient')} />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((patient) => (
                      <SelectItem key={patient.id} value={String(patient.id)}>
                        {patient.full_name} ({formatPhone(patient.phone)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <FormField
                label={
                  type === 'CARE_PLAN'
                    ? t('whatsapp.carePlanInstructions')
                    : t('whatsapp.messageBody')
                }
                hint={t('whatsapp.messageHint')}
              >
                <Textarea
                  rows={6}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  required
                />
              </FormField>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={!patientId || !text.trim()}>
                  <Send className="h-4 w-4" />
                  {t('whatsapp.sendViaWhatsApp')}
                </Button>
                {/* Always available, gateway or no gateway. */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={sendByHand}
                  disabled={!patientId || !text.trim()}
                  title={t('whatsapp.openInWhatsAppHint')}
                >
                  <ExternalLink className="h-4 w-4" />
                  {t('whatsapp.openInWhatsApp')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>{t('whatsapp.recentLog')}</CardTitle>
              <CardDescription>{t('whatsapp.queueDesc')}</CardDescription>
            </div>
            {isAdmin ? (
              <Button
                variant="outline"
                size="sm"
                onClick={flushQueue}
                disabled={flushing || !queue?.queued}
              >
                <Zap className="h-4 w-4" />
                {t('whatsapp.sendNow')}
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {!logs.length ? (
              <EmptyState
                icon={MessageCircle}
                title={t('whatsapp.noRecentMessages')}
                description={t('whatsapp.noRecentMessagesDesc')}
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('whatsapp.colWhen')}</TableHead>
                    <TableHead>{t('whatsapp.colPhone')}</TableHead>
                    <TableHead>{t('whatsapp.colType')}</TableHead>
                    <TableHead>{t('whatsapp.colStatus')}</TableHead>
                    <TableHead className="text-end">{t('whatsapp.colActions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => {
                    const meta = STATUS_META[log.status] || STATUS_META.QUEUED
                    return (
                      <TableRow key={log.id}>
                        <TableCell>{formatDateTime(log.created_at)}</TableCell>
                        <TableCell className="font-mono text-xs">{formatPhone(log.phone)}</TableCell>
                        <TableCell>
                          {t(MESSAGE_TYPE_KEYS[log.message_type] || '', log.message_type)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={meta.variant}>{t(meta.key)}</Badge>
                          {log.status === 'FAILED' && log.last_error ? (
                            <p
                              className="mt-1 max-w-[16rem] truncate text-xs text-muted-foreground"
                              title={log.last_error}
                            >
                              {log.last_error}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            {log.status === 'FAILED' ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => retryMessage(log.id)}
                                title={t('whatsapp.retry')}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </Button>
                            ) : null}
                            {log.wa_me_url ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openInWhatsApp(log.wa_me_url)}
                                title={t('whatsapp.openInWhatsAppHint')}
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            ) : null}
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
    </div>
  )
}
