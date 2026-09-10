import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils.js'

const Sheet = DialogPrimitive.Root
const SheetTrigger = DialogPrimitive.Trigger
const SheetClose = DialogPrimitive.Close
const SheetPortal = DialogPrimitive.Portal

const SheetOverlay = React.forwardRef(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-foreground/35 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className,
    )}
    {...props}
  />
))

SheetOverlay.displayName = DialogPrimitive.Overlay.displayName

// Panels are positioned with logical properties, so a panel anchored to
// the "start" edge lands on the left in English and the right in Arabic.
// The previous physical left-0/right-0 meant the Arabic nav drawer slid in
// from the wrong edge — nowhere near the button that opened it — which read
// as the mobile menu simply not working.
//
// The slide animation, though, is physical: it translates along X, and CSS
// has no logical equivalent. Expressing it as `slide-in-from-left` plus an
// `rtl:slide-in-from-right` override puts two matching rules on the same
// element and leaves the winner to stylesheet order — which is what made
// the drawer jump. So the physical direction is resolved once, in JS, and
// exactly one animation class is ever emitted.
const SIDE_POSITION = {
  start: 'inset-y-0 start-0 h-full w-[min(92vw,24rem)] border-e',
  end: 'inset-y-0 end-0 h-full w-[min(92vw,24rem)] border-s',
}

const SIDE_ANIMATION = {
  left: 'data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left',
  right: 'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
}

/** Which screen edge a logical side lands on, given the page direction. */
function physicalEdge(side, isRtl) {
  const start = isRtl ? 'right' : 'left'
  const end = isRtl ? 'left' : 'right'
  return side === 'start' ? start : end
}

const SheetContent = React.forwardRef(({ className, side = 'end', children, ...props }, ref) => {
  // Read at mount: the panel is portalled and mounts fresh on every open,
  // and a language switch re-renders the tree, so this can't go stale.
  const isRtl =
    typeof document !== 'undefined' && document.documentElement.dir === 'rtl'

  // Physical names stay accepted, but now mean reading-start/reading-end.
  const logicalSide = side === 'left' || side === 'start' ? 'start' : 'end'

  return (
  <SheetPortal>
    <SheetOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed z-50 flex flex-col gap-5 bg-card p-6 shadow-2xl transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out duration-300',
        SIDE_POSITION[logicalSide],
        SIDE_ANIMATION[physicalEdge(logicalSide, isRtl)],
        className,
      )}
      {...props}
    >
      {children}
      {/* end-4, not right-4: in Arabic a right-pinned close button lands on
          top of the panel title. */}
      <DialogPrimitive.Close className="absolute end-4 top-4 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </SheetPortal>
  )
})

SheetContent.displayName = DialogPrimitive.Content.displayName

function SheetHeader({ className, ...props }) {
  // pe-10 keeps the title clear of the close button in the corner.
  return <div className={cn('flex flex-col gap-1.5 pe-10 text-start', className)} {...props} />
}

function SheetFooter({ className, ...props }) {
  return <div className={cn('mt-auto flex flex-col gap-2', className)} {...props} />
}

function SheetTitle({ className, ...props }) {
  return <DialogPrimitive.Title className={cn('font-serif text-2xl', className)} {...props} />
}

function SheetDescription({ className, ...props }) {
  return <DialogPrimitive.Description className={cn('text-sm text-muted-foreground', className)} {...props} />
}

export {
  Sheet,
  SheetPortal,
  SheetOverlay,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
