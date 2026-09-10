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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx'
import { Textarea } from '@/components/ui/textarea.jsx'

/**
 * Edit a case's money fields (total/discount), title, doctor, and notes —
 * for correcting a mistake or applying a discount after the case was opened.
 * Does not touch the treatment items or deducted stock.
 */
export default function CaseEditDialog({ caseItem, doctors, open, onOpenChange, onSaved }) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [totalUsd, setTotalUsd] = useState('0')
  const [totalSyp, setTotalSyp] = useState('0')
  const [discountUsd, setDiscountUsd] = useState('0')
  const [discountSyp, setDiscountSyp] = useState('0')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && caseItem) {
      setTitle(caseItem.title || '')
      setDoctorId(caseItem.doctor ? String(caseItem.doctor) : '')
      setTotalUsd(String(caseItem.total_usd || '0'))
      setTotalSyp(String(caseItem.total_syp || '0'))
      setDiscountUsd(String(caseItem.discount_usd || '0'))
      setDiscountSyp(String(caseItem.discount_syp || '0'))
      setNotes(caseItem.notes || '')
    }
  }, [open, caseItem])

  async function submit(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const { data } = await api.put(`cases/${caseItem.id}/`, {
        title,
        doctor: doctorId ? Number(doctorId) : null,
        total_usd: totalUsd || '0',
        total_syp: totalSyp || '0',
        discount_usd: discountUsd || '0',
        discount_syp: discountSyp || '0',
        notes,
      })
      toast.success(t('caseEdit.caseUpdated'))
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
          <DialogTitle>{t('caseEdit.title', { id: caseItem ? ` #${caseItem.id}` : '' })}</DialogTitle>
          <DialogDescription>{t('caseEdit.description')}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <FormField label={t('caseEdit.caseName')}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <FormField label={t('caseEdit.doctor')}>
            <Select value={doctorId} onValueChange={setDoctorId}>
              <SelectTrigger>
                <SelectValue placeholder={t('caseEdit.noDoctorAssigned')} />
              </SelectTrigger>
              <SelectContent>
                {(doctors || []).map((d) => (
                  <SelectItem key={d.id} value={String(d.id)}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('caseEdit.totalUsd')}>
              <Input type="number" step="0.01" min="0" value={totalUsd} onChange={(e) => setTotalUsd(e.target.value)} />
            </FormField>
            <FormField label={t('caseEdit.totalSyp')}>
              <Input type="number" step="0.01" min="0" value={totalSyp} onChange={(e) => setTotalSyp(e.target.value)} />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('caseEdit.discountUsd')} hint={t('caseEdit.discountHint')}>
              <Input type="number" step="0.01" min="0" value={discountUsd} onChange={(e) => setDiscountUsd(e.target.value)} />
            </FormField>
            <FormField label={t('caseEdit.discountSyp')}>
              <Input type="number" step="0.01" min="0" value={discountSyp} onChange={(e) => setDiscountSyp(e.target.value)} />
            </FormField>
          </div>
          <FormField label={t('common.notes')}>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t('caseEdit.saving') : t('caseEdit.saveChanges')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
