import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Lock, LockOpen, MessageCircle, Pencil, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import CaseEditDialog from '@/components/case-edit-dialog.jsx'
import CurrencyPair from '@/components/currency-pair.jsx'
import EmptyState from '@/components/empty-state.jsx'
import PageHeader from '@/components/page-header.jsx'
import RecordPaymentDialog from '@/components/record-payment-dialog.jsx'
import { AppointmentStatusBadge, PaymentStatusBadge } from '@/components/status-badge.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Badge } from '@/components/ui/badge.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.jsx'
import { formatDate, formatSYP, formatTime, formatUSD } from '@/lib/format.js'

export default function CaseDetail() {
  const { t } = useTranslation()
  const { id } = useParams()
  const [caseItem, setCaseItem] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [doctors, setDoctors] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [showPay, setShowPay] = useState(false)
  const [showEdit, setShowEdit] = useState(false)

  function load() {
    return Promise.all([
      api.get(`cases/${id}/`).then((r) => setCaseItem(r.data)),
      api.get('appointments/', { params: { case: id } }).then((r) => setAppointments(r.data)),
      api.get('doctors/', { params: { all: 1 } }).then((r) => setDoctors(r.data)),
    ])
  }

  useEffect(() => {
    load()
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function sendSummary() {
    const toastId = toast.loading(t('caseDetail.sendingSummary'))
    try {
      const { data } = await api.post('whatsapp/send/', {
        message_type: 'INVOICE',
        invoice_id: caseItem.id,
      })
      // Queued, not delivered — and the link lets the desk send it by hand
      // straight away if the gateway is down.
      toast.success(t('caseDetail.summaryQueuedFor', { name: caseItem.patient_name }), {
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

  async function toggleClosed() {
    const nextStatus = caseItem.status === 'CLOSED' ? 'OPEN' : 'CLOSED'
    try {
      const { data } = await api.put(`cases/${caseItem.id}/`, { status: nextStatus })
      setCaseItem(data)
      toast.success(nextStatus === 'CLOSED' ? t('caseDetail.caseClosed') : t('caseDetail.caseReopened'))
    } catch (err) {
      toast.error(errorText(err))
    }
  }

  if (loading) {
    return <Skeleton className="h-[36rem] w-full rounded-[1.75rem]" />
  }

  if (error || !caseItem) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t('caseDetail.couldNotLoad')}</AlertTitle>
        <AlertDescription>{error || t('caseDetail.notFound')}</AlertDescription>
      </Alert>
    )
  }

  const hasBalance = Number(caseItem.balance_usd) > 0 || Number(caseItem.balance_syp) > 0

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild className="w-fit">
        <Link to="/cases">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t('caseDetail.backToCases')}
        </Link>
      </Button>

      <PageHeader
        eyebrow={t('caseDetail.caseHash', { id: caseItem.id })}
        title={caseItem.title}
        description={`${caseItem.patient_name}${caseItem.doctor_name ? ` · ${caseItem.doctor_name}` : ''}`}
        actions={
          <>
            {hasBalance ? (
              <Button onClick={() => setShowPay(true)}>
                <Wallet className="h-4 w-4" />
                {t('caseDetail.recordPayment')}
              </Button>
            ) : null}
            <Button variant="outline" onClick={() => setShowEdit(true)}>
              <Pencil className="h-4 w-4" />
              {t('common.edit')}
            </Button>
            <Button variant="outline" onClick={sendSummary}>
              <MessageCircle className="h-4 w-4" />
              {t('caseDetail.sendSummary')}
            </Button>
            {caseItem.status !== 'CANCELLED' ? (
              <Button variant="outline" onClick={toggleClosed}>
                {caseItem.status === 'CLOSED' ? (
                  <>
                    <LockOpen className="h-4 w-4" />
                    {t('caseDetail.reopenCase')}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    {t('caseDetail.closeCase')}
                  </>
                )}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <PaymentStatusBadge status={caseItem.payment_status} />
        <Badge variant="outline">{t(`domain.caseStatus.${caseItem.status}`, caseItem.status)}</Badge>
      </div>

      {caseItem.status === 'OPEN' && hasBalance === false && caseItem.payment_status === 'PAID' ? (
        <Alert variant="success">
          <AlertTitle>{t('caseDetail.fullyPaid')}</AlertTitle>
          <AlertDescription>{t('caseDetail.fullyPaidDesc')}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t('caseDetail.chargedAfterDiscount')}</p>
            <div className="mt-3">
              <CurrencyPair usd={caseItem.net_total_usd} syp={caseItem.net_total_syp} compact className="sm:grid-cols-1" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t('caseDetail.paid')}</p>
            <div className="mt-3">
              <CurrencyPair usd={caseItem.paid_usd} syp={caseItem.paid_syp} compact className="sm:grid-cols-1" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t('caseDetail.balance')}</p>
            <div className="mt-3">
              <CurrencyPair usd={caseItem.balance_usd} syp={caseItem.balance_syp} compact className="sm:grid-cols-1" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t('caseDetail.doctorCommission')}</p>
            <div className="mt-3">
              <CurrencyPair usd={caseItem.commission_usd} syp={caseItem.commission_syp} compact className="sm:grid-cols-1" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('caseDetail.treatments')}</CardTitle>
            <CardDescription>{t('caseDetail.treatmentsDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('caseDetail.colTreatment')}</TableHead>
                  <TableHead>{t('caseDetail.colQty')}</TableHead>
                  <TableHead>{t('caseDetail.colUnitPrice')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {caseItem.items.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-semibold">{item.service_name}</TableCell>
                    <TableCell>{Number(item.quantity)}</TableCell>
                    <TableCell>
                      {Number(item.unit_selling_usd) > 0 ? formatUSD(item.unit_selling_usd) : formatSYP(item.unit_selling_syp)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {caseItem.materials.length ? (
              <div className="mt-4 rounded-[1.5rem] border border-border/70 bg-white/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{t('caseDetail.materialsConsumed')}</p>
                <p className="mt-2 text-sm text-foreground">
                  {caseItem.materials.map((m) => `${Number(m.quantity_used)} × ${m.item_name}`).join(', ')}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('caseDetail.payments')}</CardTitle>
            <CardDescription>{t('caseDetail.paymentsDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            {!caseItem.payments.length ? (
              <EmptyState icon={Wallet} title={t('caseDetail.noPaymentsYet')} description={t('caseDetail.noPaymentsYetDesc')} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('caseDetail.colDate')}</TableHead>
                    <TableHead>USD</TableHead>
                    <TableHead>SYP</TableHead>
                    <TableHead>{t('caseDetail.colNote')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {caseItem.payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{formatDate(p.paid_on)}</TableCell>
                      <TableCell>{formatUSD(p.amount_usd)}</TableCell>
                      <TableCell>{formatSYP(p.amount_syp)}</TableCell>
                      <TableCell className="text-muted-foreground">{p.note || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('caseDetail.appointments')}</CardTitle>
          <CardDescription>{t('caseDetail.appointmentsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {!appointments.length ? (
            <EmptyState icon={CalendarDays} title={t('caseDetail.noAppointments')} description={t('caseDetail.noAppointmentsDesc')} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('caseDetail.colWhen')}</TableHead>
                  <TableHead>{t('caseDetail.colDoctor')}</TableHead>
                  <TableHead>{t('caseDetail.colStatus')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {appointments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      {formatDate(a.scheduled_at)} {t('caseDetail.at')} {formatTime(a.scheduled_at)}
                    </TableCell>
                    <TableCell>{a.doctor_name}</TableCell>
                    <TableCell>
                      <AppointmentStatusBadge status={a.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {caseItem.notes ? (
        <Card>
          <CardHeader>
            <CardTitle>{t('caseDetail.notes')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-6 text-foreground">{caseItem.notes}</p>
          </CardContent>
        </Card>
      ) : null}

      <RecordPaymentDialog
        caseItem={caseItem}
        open={showPay}
        onOpenChange={setShowPay}
        onSaved={(updated) => setCaseItem(updated)}
      />
      <CaseEditDialog
        caseItem={caseItem}
        doctors={doctors}
        open={showEdit}
        onOpenChange={setShowEdit}
        onSaved={(updated) => setCaseItem(updated)}
      />
    </div>
  )
}
