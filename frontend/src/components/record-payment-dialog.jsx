import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import FormField from '@/components/form-field.jsx'
import { Button } from '@/components/ui/button.jsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx'
import { Input } from '@/components/ui/input.jsx'
import { formatSYP, formatUSD } from '@/lib/format.js'

const today = () => new Date().toISOString().slice(0, 10)

/**
 * Shared "record a payment against a case" dialog.
 * Pass the case object; calls onSaved(updatedCase) after a successful payment.
 */
export default function RecordPaymentDialog({ caseItem, open, onOpenChange, onSaved }) {
  const { t } = useTranslation()
  const [amountUsd, setAmountUsd] = useState('0')
  const [amountSyp, setAmountSyp] = useState('0')
  const [paidOn, setPaidOn] = useState(today)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && caseItem) {
      setAmountUsd(String(caseItem.balance_usd || '0'))
      setAmountSyp(String(caseItem.balance_syp || '0'))
      setPaidOn(today())
      setNote('')
    }
  }, [open, caseItem])

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const { data } = await api.post(`cases/${caseItem.id}/payment/`, {
        amount_usd: amountUsd || '0',
        amount_syp: amountSyp || '0',
        paid_on: paidOn,
        note,
      })
      toast.success(t('recordPayment.paymentRecordedFor', { name: caseItem.patient_name }))
      onOpenChange(false)
      onSaved?.(data)
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('recordPayment.title', { suffix: caseItem ? ` — ${caseItem.title}` : '' })}</DialogTitle>
          <DialogDescription>
            {caseItem
              ? t('recordPayment.outstandingDesc', { usd: formatUSD(caseItem.balance_usd), syp: formatSYP(caseItem.balance_syp) })
              : ''}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('recordPayment.amountUsd')}>
              <Input type="number" step="0.01" min="0" value={amountUsd} onChange={(e) => setAmountUsd(e.target.value)} />
            </FormField>
            <FormField label={t('recordPayment.amountSyp')}>
              <Input type="number" step="0.01" min="0" value={amountSyp} onChange={(e) => setAmountSyp(e.target.value)} />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('recordPayment.paymentDate')} required>
              <Input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} required />
            </FormField>
            <FormField label={t('common.notes')}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('recordPayment.notePlaceholder')} />
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t('recordPayment.saving') : t('caseDetail.recordPayment')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
