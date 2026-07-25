import { useEffect, useMemo, useState } from 'react'
import { MessageCircle, ReceiptText } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import CurrencyPair from '@/components/currency-pair.jsx'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { PaymentStatusBadge } from '@/components/status-badge.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import { Input } from '@/components/ui/input.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.jsx'
import { formatDateTime } from '@/lib/format.js'

function InvoicesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-12 w-72 max-w-full" />
        <Skeleton className="h-5 w-[36rem] max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-[1.75rem]" />
        ))}
      </div>
      <Skeleton className="h-[38rem] rounded-[1.75rem]" />
    </div>
  )
}

function SummaryCard({ label, value, note }) {
  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <p className="mt-3 text-2xl font-semibold">{value}</p>
        <p className="mt-1 text-sm text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  )
}

export default function Invoices() {
  const [invoices, setInvoices] = useState([])
  const [date, setDate] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  function load() {
    setLoading(true)
    setError('')
    api
      .get('invoices/', { params: date ? { date } : {} })
      .then((response) => setInvoices(response.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [date])

  async function sendInvoice(invoice) {
    const toastId = toast.loading(`Sending invoice #${invoice.id}...`)
    try {
      await api.post('whatsapp/send/', { message_type: 'INVOICE', invoice_id: invoice.id })
      toast.success(`Invoice #${invoice.id} sent to ${invoice.patient_name}.`, { id: toastId })
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  const paidCount = useMemo(() => invoices.filter((invoice) => invoice.payment_status === 'PAID').length, [invoices])
  const partialCount = useMemo(() => invoices.filter((invoice) => invoice.payment_status === 'PARTIAL').length, [invoices])

  if (loading && !invoices.length) {
    return <InvoicesSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Invoices"
        title="Invoice history"
        description="Review completed checkouts, keep commission visibility clear, and send invoice receipts over WhatsApp."
        actions={
          <FormField label="Filter by date" className="w-full sm:w-52">
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </FormField>
        }
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Invoice issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label="Invoices loaded" value={invoices.length} note={date ? 'Filtered to the selected day.' : 'Showing all available invoices.'} />
        <SummaryCard label="Paid in full" value={paidCount} note="Completed invoices with both ledgers reconciled." />
        <SummaryCard label="Partial payments" value={partialCount} note="Invoices still carrying an outstanding balance." />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invoice ledger</CardTitle>
          <CardDescription>Monetary values stay explicit in both currencies so receipts never merge the clinic ledgers.</CardDescription>
        </CardHeader>
        <CardContent>
          {!invoices.length ? (
            <EmptyState
              icon={ReceiptText}
              title="No invoices found"
              description="Try a different date or complete a new checkout to populate the invoice ledger."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Doctor</TableHead>
                  <TableHead>Services</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Commission</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-semibold">{invoice.id}</TableCell>
                    <TableCell>{formatDateTime(invoice.created_at)}</TableCell>
                    <TableCell>{invoice.patient_name}</TableCell>
                    <TableCell>{invoice.doctor_name}</TableCell>
                    <TableCell>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        {invoice.services.map((service) => (
                          <div key={`${invoice.id}-${service.service_name}`}>{service.quantity} × {service.service_name}</div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <CurrencyPair usd={invoice.paid_usd} syp={invoice.paid_syp} compact className="sm:grid-cols-1" />
                    </TableCell>
                    <TableCell>
                      <CurrencyPair
                        usd={invoice.doctor_commission_usd}
                        syp={invoice.doctor_commission_syp}
                        compact
                        className="sm:grid-cols-1"
                      />
                    </TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={invoice.payment_status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => sendInvoice(invoice)}>
                        <MessageCircle className="h-4 w-4" />
                        Send
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
