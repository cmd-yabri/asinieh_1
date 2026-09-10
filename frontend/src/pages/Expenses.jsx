import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pencil, Search, Trash2, Wallet } from 'lucide-react'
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
import { EXPENSE_CATEGORY_CODES, MANUAL_EXPENSE_CATEGORY_CODES } from '@/lib/domain.js'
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
  const { t } = useTranslation()
  const [expenses, setExpenses] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')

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
        toast.success(t('expenses.expenseUpdated'))
      } else {
        await api.post('expenses/', form)
        toast.success(t('expenses.expenseAdded'))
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
    const toastId = toast.loading(t('expenses.removingExpense'))
    try {
      await api.delete(`expenses/${deleteTarget.id}/`)
      toast.success(t('expenses.expenseRemoved'), { id: toastId })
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

  const visibleExpenses = useMemo(
    () =>
      expenses.filter(
        (expense) =>
          (categoryFilter === 'ALL' || expense.category === categoryFilter) &&
          (expense.description || '').toLowerCase().includes(search.toLowerCase()),
      ),
    [expenses, categoryFilter, search],
  )
  const totalUsd = useMemo(
    () => visibleExpenses.reduce((sum, expense) => sum + Number(expense.amount_usd || 0), 0),
    [visibleExpenses],
  )
  const totalSyp = useMemo(
    () => visibleExpenses.reduce((sum, expense) => sum + Number(expense.amount_syp || 0), 0),
    [visibleExpenses],
  )

  if (loading && !expenses.length) {
    return <ExpensesSkeleton />
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={t('expenses.eyebrow')} title={t('expenses.title')} description={t('expenses.description')} />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{t('expenses.issue')}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label={t('expenses.entries')} value={expenses.length} note={t('expenses.entriesNote')} />
        <SummaryCard label={t('expenses.usdExpenses')} value={formatUSD(totalUsd)} note={t('expenses.usdExpensesNote')} />
        <SummaryCard label={t('expenses.sypExpenses')} value={formatSYP(totalSyp)} note={t('expenses.sypExpensesNote')} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.95fr,1.05fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editingId ? t('expenses.editExpense') : t('expenses.addExpense')}</CardTitle>
            <CardDescription>{t('expenses.formDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={submit}>
              <FormField label={t('expenses.category')}>
                <Select value={form.category} onValueChange={(value) => setForm({ ...form, category: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MANUAL_EXPENSE_CATEGORY_CODES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {t(`domain.expenseCategories.${code}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label={t('expenses.amountUsd')}>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.amount_usd}
                    onChange={(event) => setForm({ ...form, amount_usd: event.target.value })}
                  />
                </FormField>
                <FormField label={t('expenses.amountSyp')}>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.amount_syp}
                    onChange={(event) => setForm({ ...form, amount_syp: event.target.value })}
                  />
                </FormField>
              </div>

              <FormField label={t('expenses.date')} required>
                <Input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required />
              </FormField>

              <FormField label={t('expenses.description')}>
                <Input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </FormField>

              <div className="flex flex-wrap gap-3">
                <Button type="submit">{editingId ? t('expenses.saveExpense') : t('expenses.addExpense')}</Button>
                {editingId ? (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    {t('expenses.cancelEdit')}
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle>{t('expenses.expenseHistory')}</CardTitle>
                <CardDescription>{t('expenses.expenseHistoryDesc')}</CardDescription>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-[180px]">
                  <Search className="pointer-events-none absolute start-3 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Input className="ps-9" placeholder={t('expenses.searchDescription')} value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">{t('expenses.allCategories')}</SelectItem>
                    {EXPENSE_CATEGORY_CODES.map((code) => (
                      <SelectItem key={code} value={code}>{t(`domain.expenseCategories.${code}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!visibleExpenses.length ? (
              <EmptyState icon={Wallet} title={t('expenses.noExpenses')} description={t('expenses.noExpensesDesc')} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('expenses.colDate')}</TableHead>
                    <TableHead>{t('expenses.colCategory')}</TableHead>
                    <TableHead>USD</TableHead>
                    <TableHead>SYP</TableHead>
                    <TableHead>{t('expenses.colDescription')}</TableHead>
                    <TableHead className="text-end">{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleExpenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{expense.date}</TableCell>
                      <TableCell>{t(`domain.expenseCategories.${expense.category}`, expense.category)}</TableCell>
                      <TableCell>{formatUSD(expense.amount_usd)}</TableCell>
                      <TableCell>{formatSYP(expense.amount_syp)}</TableCell>
                      <TableCell>{expense.description || '—'}</TableCell>
                      <TableCell className="text-end">
                        {expense.category === 'DOCTOR_PAYOUT' ? (
                          <span className="text-xs text-muted-foreground">{t('expenses.managedFromDoctors')}</span>
                        ) : (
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
                              {t('common.edit')}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(expense)}>
                              <Trash2 className="h-4 w-4" />
                              {t('common.delete')}
                            </Button>
                          </div>
                        )}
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
            <DialogTitle>{t('expenses.deleteExpense')}</DialogTitle>
            <DialogDescription>{t('expenses.deleteExpenseDesc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t('expenses.keepExpense')}
            </Button>
            <Button variant="destructive" onClick={remove}>
              {t('expenses.deleteEntry')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
