import { cn } from '@/lib/utils.js'
import { formatSYP, formatUSD } from '@/lib/format.js'

export default function CurrencyPair({ usd, syp, className, compact = false }) {
  return (
    <div className={cn('grid gap-2 sm:grid-cols-2', className)}>
      <div className={cn('rounded-2xl border border-border/70 bg-white/80 px-4 py-3', compact && 'px-3 py-2')}>
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">USD</div>
        <div className={cn('mt-1 font-semibold text-foreground', compact ? 'text-sm' : 'text-lg')}>{formatUSD(usd)}</div>
      </div>
      <div className={cn('rounded-2xl border border-border/70 bg-white/80 px-4 py-3', compact && 'px-3 py-2')}>
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">SYP</div>
        <div className={cn('mt-1 font-semibold text-foreground', compact ? 'text-sm' : 'text-lg')}>{formatSYP(syp)}</div>
      </div>
    </div>
  )
}
