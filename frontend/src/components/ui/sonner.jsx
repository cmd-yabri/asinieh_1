import { Toaster as Sonner } from 'sonner'

function Toaster(props) {
  return (
    <Sonner
      theme="light"
      toastOptions={{
        classNames: {
          toast: 'rounded-3xl border border-border bg-card text-card-foreground shadow-lg',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
