import { cn } from '@/lib/utils.js'

function Card({ className, ...props }) {
  return (
    <div
      className={cn('surface-glow min-w-0 rounded-[1.75rem] border bg-card/95 text-card-foreground backdrop-blur-sm', className)}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }) {
  return <div className={cn('flex flex-col gap-1.5 p-6', className)} {...props} />
}

function CardTitle({ className, ...props }) {
  return <h3 className={cn('font-serif text-2xl leading-tight tracking-[0.01em]', className)} {...props} />
}

function CardDescription({ className, ...props }) {
  return <p className={cn('text-sm text-muted-foreground', className)} {...props} />
}

function CardContent({ className, ...props }) {
  return <div className={cn('px-6 pb-6', className)} {...props} />
}

function CardFooter({ className, ...props }) {
  return <div className={cn('flex items-center gap-3 px-6 pb-6', className)} {...props} />
}

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
