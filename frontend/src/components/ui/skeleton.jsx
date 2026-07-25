import { cn } from '@/lib/utils.js'

function Skeleton({ className, ...props }) {
  return <div className={cn('animate-pulse rounded-2xl bg-muted/80', className)} {...props} />
}

export { Skeleton }
