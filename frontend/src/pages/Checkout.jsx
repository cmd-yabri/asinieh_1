import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Calculator, Plus, ReceiptText, Trash2 } from 'lucide-react'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table.jsx'
import { Textarea } from '@/components/ui/textarea.jsx'
import { formatSYP, formatUSD } from '@/lib/format.js'

function CheckoutSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-12 w-72 max-w-full" />
        <Skeleton className="h-5 w-[38rem] max-w-full" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr,0.95fr]">
        <Skeleton className="h-[42rem] rounded-[1.75rem]" />
        <div className="space-y-4">
          <Skeleton className="h-60 rounded-[1.75rem]" />
          <Skeleton className="h-[18rem] rounded-[1.75rem]" />
        </div>
      </div>
    </div>
  )
}

export default function Checkout() {
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [services, setServices] = useState([])
  const [lines, setLines] = useState([{ service_id: '', quantity: '1' }])
  const [patientId, setPatientId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [paidUsd, setPaidUsd] = useState('0')
  const [paidSyp, setPaidSyp] = useState('0')
  const [status, setStatus] = useState('PAID')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.get('patients/'), api.get('doctors/'), api.get('services/')])
      .then(([patientsResponse, doctorsResponse, servicesResponse]) => {
        setPatients(patientsResponse.data)
        setDoctors(doctorsResponse.data)
        setServices(servicesResponse.data)
      })
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }, [])

  const suggested = useMemo(() => {
    let usd = 0
    let syp = 0
    for (const line of lines) {
      const service = services.find((entry) => entry.id === Number(line.service_id))
      if (service) {
        usd += Number(service.base_price_usd) * Number(line.quantity || 0)
        syp += Number(service.base_price_syp) * Number(line.quantity || 0)
      }
    }
    return { usd, syp }
  }, [lines, services])

  const selectedPatient = patients.find((patient) => patient.id === Number(patientId))

  async function submit(event) {
    event.preventDefault()
    setError('')
    setResult(null)

    try {
      const { data } = await api.post('invoices/checkout/', {
        patient_id: Number(patientId),
        doctor_id: Number(doctorId),
        services: lines
          .filter((line) => line.service_id)
          .map((line) => ({ service_id: Number(line.service_id), quantity: Number(line.quantity) })),
        paid_usd: paidUsd || '0',
        paid_syp: paidSyp || '0',
        payment_status: status,
        notes,
      })
      setResult(data)
      setLines([{ service_id: '', quantity: '1' }])
      setPaidUsd('0')
      setPaidSyp('0')
      setNotes('')
      toast.success(`Invoice #${data.id} completed.`)
    } catch (err) {
      setError(errorText(err))
    }
  }

  if (loading) {
    return <CheckoutSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Checkout"
        title="Invoice checkout"
        description="Collect treatment charges, keep USD and SYP separate, surface allergy warnings, and show material cost plus doctor commission before the transaction closes."
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Checkout issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1fr,0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>Create invoice</CardTitle>
            <CardDescription>Select the patient, treatment lines, and payment status while keeping the ledgers explicitly separated.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <div className="grid gap-4 lg:grid-cols-2">
                <FormField label="Patient" required>
                  <Select value={patientId} onValueChange={setPatientId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose patient" />
                    </SelectTrigger>
                    <SelectContent>
                      {patients.map((patient) => (
                        <SelectItem key={patient.id} value={String(patient.id)}>
                          {patient.full_name} ({patient.phone})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField label="Doctor" required>
                  <Select value={doctorId} onValueChange={setDoctorId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose doctor" />
                    </SelectTrigger>
                    <SelectContent>
                      {doctors.map((doctor) => (
                        <SelectItem key={doctor.id} value={String(doctor.id)}>
                          {doctor.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              {selectedPatient?.allergy_warnings ? (
                <Alert variant="destructive">
                  <AlertTitle>Allergy warning</AlertTitle>
                  <AlertDescription>{selectedPatient.allergy_warnings}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Treatment lines</p>
                    <p className="text-xs text-muted-foreground">Each service contributes its own USD and SYP list price without conversion.</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLines([...lines, { service_id: '', quantity: '1' }])}
                  >
                    <Plus className="h-4 w-4" />
                    Add line
                  </Button>
                </div>

                {lines.map((line, index) => {
                  const selectedService = services.find((service) => service.id === Number(line.service_id))
                  return (
                    <div key={index} className="space-y-3 rounded-[1.5rem] border border-border/70 bg-white/70 p-4">
                      <div className="grid gap-3 md:grid-cols-[1fr,140px,auto]">
                        <FormField label="Service">
                          <Select
                            value={line.service_id}
                            onValueChange={(value) =>
                              setLines(
                                lines.map((entry, entryIndex) =>
                                  entryIndex === index ? { ...entry, service_id: value } : entry,
                                ),
                              )
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select treatment" />
                            </SelectTrigger>
                            <SelectContent>
                              {services.map((service) => (
                                <SelectItem key={service.id} value={String(service.id)}>
                                  {service.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormField>

                        <FormField label="Quantity">
                          <Input
                            type="number"
                            min="1"
                            value={line.quantity}
                            onChange={(event) =>
                              setLines(
                                lines.map((entry, entryIndex) =>
                                  entryIndex === index ? { ...entry, quantity: event.target.value } : entry,
                                ),
                              )
                            }
                          />
                        </FormField>

                        <div className="flex items-end">
                          <Button
                            type="button"
                            variant="ghost"
                            className="w-full"
                            disabled={lines.length === 1}
                            onClick={() => setLines(lines.filter((_, entryIndex) => entryIndex !== index))}
                          >
                            <Trash2 className="h-4 w-4" />
                            Remove
                          </Button>
                        </div>
                      </div>

                      {selectedService ? (
                        <CurrencyPair usd={selectedService.base_price_usd} syp={selectedService.base_price_syp} compact />
                      ) : null}
                    </div>
                  )
                })}
              </div>

              <Card className="border-border/70 bg-secondary/55">
                <CardContent className="space-y-4 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Calculator className="h-4 w-4 text-primary" />
                    Suggested list price
                  </div>
                  <CurrencyPair usd={suggested.usd} syp={suggested.syp} />
                  <p className="text-sm text-muted-foreground">
                    Reception can record the actual paid amount below; the system still keeps the USD and SYP ledgers fully separate.
                  </p>
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-[1fr,1fr,0.8fr]">
                <FormField label="Paid USD">
                  <Input type="number" step="0.01" min="0" value={paidUsd} onChange={(event) => setPaidUsd(event.target.value)} />
                </FormField>
                <FormField label="Paid SYP">
                  <Input type="number" step="0.01" min="0" value={paidSyp} onChange={(event) => setPaidSyp(event.target.value)} />
                </FormField>
                <FormField label="Payment status">
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PAID">Paid</SelectItem>
                      <SelectItem value="PARTIAL">Partial</SelectItem>
                      <SelectItem value="UNPAID">Unpaid</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <div className="rounded-[1.5rem] border border-border/70 bg-white/70 p-4">
                <PaymentStatusBadge status={status} />
                <p className="mt-3 text-sm text-muted-foreground">
                  Doctor commission is derived from profit: paid amount minus material cost, then multiplied by the doctor commission percentage.
                </p>
              </div>

              <FormField label="Notes">
                <Textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
              </FormField>

              <Button type="submit">
                <ReceiptText className="h-4 w-4" />
                Complete checkout
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Live payment snapshot</CardTitle>
              <CardDescription>Keep the two ledgers visible while the receptionist enters the actual payment.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <CurrencyPair usd={paidUsd} syp={paidSyp} />
              <div className="rounded-[1.5rem] border border-border/70 bg-white/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Current status</p>
                <div className="mt-3">
                  <PaymentStatusBadge status={status} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Checkout result</CardTitle>
              <CardDescription>The invoice summary appears here after completion, including material cost and doctor commission.</CardDescription>
            </CardHeader>
            <CardContent>
              {!result ? (
                <EmptyState
                  icon={ReceiptText}
                  title="No invoice completed yet"
                  description="Finish the checkout form to see the final invoice, inventory deduction summary, and commission breakdown."
                />
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-serif text-3xl">Invoice #{result.id}</h3>
                      <PaymentStatusBadge status={result.payment_status || status} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Created for <span className="font-semibold text-foreground">{result.patient_name}</span>
                    </p>
                  </div>

                  <Table>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-semibold">Paid amount</TableCell>
                        <TableCell>{formatUSD(result.paid_usd)}</TableCell>
                        <TableCell>{formatSYP(result.paid_syp)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold">Material cost</TableCell>
                        <TableCell>{formatUSD(result.material_cost_usd)}</TableCell>
                        <TableCell>{formatSYP(result.material_cost_syp)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-semibold">Doctor commission</TableCell>
                        <TableCell>{formatUSD(result.doctor_commission_usd)}</TableCell>
                        <TableCell>{formatSYP(result.doctor_commission_syp)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>

                  <div className="rounded-[1.5rem] border border-border/70 bg-white/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Materials deducted</p>
                    <p className="mt-2 text-sm text-foreground">
                      {result.materials.map((material) => `${material.quantity_used} × ${material.item_name}`).join(', ') || 'No materials were deducted.'}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
