import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils.js'

const alertVariants = cva('relative w-full rounded-[1.5rem] border px-4 py-3 text-sm', {
  variants: {
    variant: {
      default: 'border-border bg-white/80 text-foreground',
      success: 'border-success/20 bg-success-soft text-success',
      warning: 'border-warning/20 bg-warning-soft text-warning',
      destructive: 'border-destructive/20 bg-destructive/10 text-destructive',
      info: 'border-info/20 bg-info-soft text-info',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

function Alert({ className, variant, ...props }) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />
}

function AlertTitle({ className, ...props }) {
  return <h5 className={cn('mb-1 font-semibold tracking-tight', className)} {...props} />
}

function AlertDescription({ className, ...props }) {
  return <div className={cn('text-sm [&_p]:leading-relaxed', className)} {...props} />
}

export { Alert, AlertTitle, AlertDescription }
