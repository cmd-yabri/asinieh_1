import { cn } from '@/lib/utils.js'

export default function EmptyState({ icon: Icon, title, description, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-border bg-white/60 px-6 py-10 text-center', className)}>
      {Icon ? (
        <div className="mb-4 rounded-full bg-accent p-3 text-accent-foreground">
          <Icon className="h-6 w-6" />
        </div>
      ) : null}
      <h3 className="font-serif text-2xl">{title}</h3>
      {description ? <p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p> : null}
    </div>
  )
}
