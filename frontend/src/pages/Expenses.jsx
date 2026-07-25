import { useEffect, useMemo, useState } from 'react'
import { Pencil, Trash2, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import api, { errorText } from '../api.js'
import EmptyState from '@/components/empty-state.jsx'
import FormField from '@/components/form-field.jsx'
import PageHeader from '@/components/page-header.jsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.jsx'
import { Button } from '@/components/ui/button.jsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card.jsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx'
import { Input } from '@/components/ui/input.jsx'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx'
import { Skeleton } from '@/components/ui/skeleton.jsx'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.jsx'
import { EXPENSE_CATEGORIES } from '@/lib/domain.js'
import { formatSYP, formatUSD } from '@/lib/format.js'

const empty = {
  category: 'OTHER',
  amount_usd: '0',
  amount_syp: '0',
  description: '',
  date: new Date().toISOString().slice(0, 10),
}

function ExpensesSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-12 w-72 max-w-full" />
        <Skeleton className="h-5 w-[34rem] max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-[1.75rem]" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Skeleton className="h-[30rem] rounded-[1.75rem]" />
        <Skeleton className="h-[30rem] rounded-[1.75rem]" />
      </div>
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

export default function Expenses() {
  const [expenses, setExpenses] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [deleteTarget, setDeleteTarget] = useState(null)

  function load() {
    setLoading(true)
    setError('')
    api
      .get('expenses/')
      .then((response) => setExpenses(response.data))
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      if (editingId) {
        await api.put(`expenses/${editingId}/`, form)
        toast.success('Expense updated.')
      } else {
        await api.post('expenses/', form)
        toast.success('Expense added.')
      }
      setForm(empty)
      setEditingId(null)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function remove() {
    if (!deleteTarget) return
    const toastId = toast.loading('Removing expense...')
    try {
      await api.delete(`expenses/${deleteTarget.id}/`)
      toast.success('Expense removed.', { id: toastId })
      setDeleteTarget(null)
      load()
    } catch (err) {
      toast.error(errorText(err), { id: toastId })
    }
  }

  function resetForm() {
    setEditingId(null)
    setForm(empty)
  }

  const totalUsd = useMemo(
    () => expenses.reduce((sum, expense) => sum + Number(expense.amount_usd || 0), 0),
    [expenses],
  )
  const totalSyp = useMemo(
    () => expenses.reduce((sum, expense) => sum + Number(expense.amount_syp || 0), 0),
    [expenses],
  )

  if (loading && !expenses.length) {
    return <ExpensesSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Expenses"
        title="Expense ledger"
        description="Record operational spending with category control while keeping USD and SYP totals independent."
      />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Expense issue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label="Entries" value={expenses.length} note="All current expense records loaded from the backend." />
        <SummaryCard label="USD expenses" value={formatUSD(totalUsd)} note="Total of the USD expense ledger." />
        <SummaryCard label="SYP expenses" value={formatSYP(totalSyp)} note="Total of the SYP expense ledger." />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? 'Edit expense' : 'Add expense'}</CardTitle>
            <CardDescription>Capture the category, date, description, and both ledger amounts for the expense entry.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label="Category">
                <Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Amount USD">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.amount_usd}
                    onChange={(event) => setForm({ ...form, amount_usd: event.target.value })}
                  />
                </FormField>
                <FormField label="Amount SYP">
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.amount_syp}
                    onChange={(event) => setForm({ ...form, amount_syp: event.target.value })}
                  />
                </FormField>
              </div>

              <FormField label="Date" required>
                <Input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required />
              </FormField>

              <FormField label="Description">
                <Input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </FormField>

              <div className="flex flex-wrap gap-3">
                <Button type="submit">{editingId ? 'Save expense' : 'Add expense'}</Button>
                {editingId ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel edit
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Expense history</CardTitle>
            <CardDescription>Review spending by category and keep both currencies visible in every row.</CardDescription>
          </CardHeader>
          <CardContent>
            {!expenses.length ? (
              <EmptyState
                icon={Wallet}
                title="No expenses recorded"
                description="Add the clinic’s first expense to start the operational ledger."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>USD</TableHead>
                    <TableHead>SYP</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{expense.date}</TableCell>
                      <TableCell>{EXPENSE_CATEGORIES.find(([value]) => value === expense.category)?.[1] || expense.category}</TableCell>
                      <TableCell>{formatUSD(expense.amount_usd)}</TableCell>
                      <TableCell>{formatSYP(expense.amount_syp)}</TableCell>
                      <TableCell>{expense.description || '—'}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingId(expense.id)
                              setForm({
                                category: expense.category,
                                amount_usd: expense.amount_usd,
                                amount_syp: expense.amount_syp,
                                description: expense.description,
                                date: expense.date,
                              })
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                            Edit
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(expense)}>
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete expense</DialogTitle>
            <DialogDescription>
              This removes the selected expense entry from the ledger. The action cannot be undone from the frontend.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Keep expense
            </Button>
            <Button variant="destructive" onClick={remove}>
              Delete entry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
