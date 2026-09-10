import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils.js'
import { Label } from '@/components/ui/label.jsx'

export default function FormField({ label, required = false, hint, className, children }) {
  const { t } = useTranslation()
  return (
    <label className={cn('flex w-full min-w-0 flex-col gap-2', className)}>
      <div className="flex items-center gap-2">
        <Label>{label}</Label>
        {required && <span className="text-xs font-semibold uppercase tracking-[0.16em] text-destructive">{t('common.required')}</span>}
      </div>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </label>
  )
}
