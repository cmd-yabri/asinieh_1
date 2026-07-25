import * as React from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'
import { cn } from '@/lib/utils.js'

const Label = React.forwardRef(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    className={cn('text-sm font-semibold text-foreground/90 peer-disabled:cursor-not-allowed peer-disabled:opacity-70', className)}
    {...props}
  />
))

Label.displayName = LabelPrimitive.Root.displayName

export { Label }
