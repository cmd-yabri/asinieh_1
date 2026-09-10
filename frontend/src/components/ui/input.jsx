import * as React from 'react'
import { cn } from '@/lib/utils.js'

// Native form controls render their digits according to the *document's*
// language. With <html lang="ar"> the browser draws date pickers, steppers
// and number fields in Eastern Arabic-Indic numerals (٠١٢٣) — which the
// clinic does not use; they write prices and dates in Western digits.
//
// Forcing lang="en" on just these controls keeps the digits Western while
// leaving the document's real language intact for screen readers, spell
// checking and text rendering. Done here rather than on ~30 call sites so
// no future input can quietly miss it.
const WESTERN_DIGIT_TYPES = new Set([
  'number',
  'date',
  'datetime-local',
  'time',
  'month',
  'week',
  'tel',
])

const Input = React.forwardRef(({ className, type, lang, ...props }, ref) => {
  return (
    <input
      type={type}
      lang={lang ?? (WESTERN_DIGIT_TYPES.has(type) ? 'en' : undefined)}
      className={cn(
        'flex h-11 w-full min-w-0 rounded-2xl border border-input bg-white/90 px-4 py-2 text-sm shadow-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      ref={ref}
      {...props}
    />
  )
})

Input.displayName = 'Input'

export { Input }
