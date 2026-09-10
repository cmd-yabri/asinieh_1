import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { FolderPlus, Wallet } from 'lucide-react'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import RecordPaymentDialog from '@/components/record-payment-dialog.jsx'
import { PaymentStatusBadge } from '@/components/status-badge.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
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
import { formatPhone, formatSYP, formatUSD } from '@/lib/format.js'

/**
 * Checkout = collect what a patient owes. Pick a patient, see their outstanding
 * cases, and take a payment. To bill a new treatment, open a case instead.
 */
export default function Checkout() {
  const { t } = useTranslation()
  const [patients, setPatients] = useState([])
  const [patientId, setPatientId] = useState('')
  const [cases, setCases] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingCases, setLoadingCases] = useState(false)
  const [error, setError] = useState('')
  const [payTarget, setPayTarget] = useState(null)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    api
      .get('patients/')
      .then((r) => setPatients(r.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }, [])

  // Prefill patient from an appointment "Collect payment" action.
  useEffect(() => {
    if (location.state?.patientId) setPatientId(String(location.state.patientId))
  }, [location.state])

  function loadCases(pid) {
    if (!pid) {
      setCases([])
      return
    }
    setLoadingCases(true)
    api
      .get('cases/', { params: { patient: pid } })
      .then((r) => setCases(r.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoadingCases(false))
  }

  useEffect(() => {
    loadCases(patientId)
  }, [patientId])

  const selectedPatient = patients.find((p) => p.id === Number(patientId))
  const outstanding = useMemo(
    () => cases.filter((c) => Number(c.balance_usd) > 0 || Number(c.balance_syp) > 0),
    [cases],
  )
  const owedUsd = outstanding.reduce((s, c) => s + Number(c.balance_usd || 0), 0)
  const owedSyp = outstanding.reduce((s, c) => s + Number(c.balance_syp || 0), 0)

  if (loading) {
    return <Skeleton className="h-[32rem] w-full rounded-[1.75rem]" />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t('checkout.eyebrow')}
        title={t('checkout.title')}
        description={t('checkout.description')}
        actions={
          <Button variant="outline" onClick={() => navigate('/cases')}>
            <FolderPlus className="h-4 w-4" />
            {t('checkout.newCase')}
          </Button>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('checkout.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t('checkout.patient')}</CardTitle>
          <CardDescription>{t('checkout.choosePatientDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <FormField label={t('checkout.patient')} className="max-w-md">
            <Select value={patientId} onValueChange={setPatientId}>
              <SelectTrigger>
                <SelectValue placeholder={t('checkout.choosePatient')} />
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

          {selectedPatient?.allergy_warnings ? (
            <Alert variant="destructive" className="mt-4">
              <AlertTitle>{t('checkout.allergyWarning')}</AlertTitle>
              <AlertDescription>{selectedPatient.allergy_warnings}</AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {patientId ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{t('checkout.outstandingCases')}</CardTitle>
                <CardDescription>{t('checkout.outstandingCasesDesc', { name: selectedPatient?.full_name })}</CardDescription>
              </div>
              <div className="rounded-[1.5rem] bg-secondary/60 px-4 py-2 text-sm">
                <span className="text-muted-foreground">{t('checkout.totalOwed')}</span>
                <span className="font-semibold text-foreground">{formatUSD(owedUsd)}</span>
                <span className="text-muted-foreground"> · </span>
                <span className="font-semibold text-foreground">{formatSYP(owedSyp)}</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {loadingCases ? (
              <Skeleton className="h-40 w-full rounded-[1.5rem]" />
            ) : !outstanding.length ? (
              <EmptyState icon={Wallet} title={t('checkout.nothingOutstanding')} description={t('checkout.nothingOutstandingDesc')} />
            ) : (
              outstanding.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col gap-4 rounded-[1.5rem] border border-border/70 bg-white/75 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-foreground">{c.title}</p>
                      <PaymentStatusBadge status={c.payment_status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {t('checkout.balanceLine', { usd: formatUSD(c.balance_usd), syp: formatSYP(c.balance_syp) })}
                    </p>
                  </div>
                  <Button onClick={() => setPayTarget(c)}>
                    <Wallet className="h-4 w-4" />
                    {t('checkout.recordPayment')}
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      <RecordPaymentDialog
        caseItem={payTarget}
        open={Boolean(payTarget)}
        onOpenChange={(open) => !open && setPayTarget(null)}
        onSaved={() => loadCases(patientId)}
      />
    </div>
  )
}
