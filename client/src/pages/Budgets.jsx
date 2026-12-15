import { useEffect, useState } from 'react'
import { Edit3, Plus, Trash2 } from 'lucide-react'
import { createBudget, deleteBudget, listBudgets, updateBudget } from '../api/budgets'
import { listTransactions } from '../api/transactions'
import EmptyState from '../components/EmptyState'
import { Alert, Loading } from '../components/Feedback'
import Modal from '../components/Modal'
import { addSafePaise } from '../utils/budget'
import { toLocalMonthBounds } from '../utils/date'
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../utils/money'

const monthOptions = Array.from({ length: 12 }, (_, index) => ({
  value: index + 1,
  label: new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date(2026, index, 1)),
}))

export default function Budgets() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [budgets, setBudgets] = useState([])
  const [transactions, setTransactions] = useState([])
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deletePending, setDeletePending] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [form, setForm] = useState({ category: '', limitRupees: '' })
  const [formError, setFormError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let ignore = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [monthlyBudgets, bounds] = await Promise.all([
          listBudgets({ month, year }),
          Promise.resolve(toLocalMonthBounds(year, month)),
        ])
        const all = []
        let page = 1
        while (true) {
          const result = await listTransactions({ page, limit: 100, type: 'expense', ...bounds })
          all.push(...result.transactions)
          if (page >= result.pagination.totalPages) break
          page += 1
        }
        if (!ignore) {
          setBudgets(monthlyBudgets)
          setTransactions(all)
        }
      } catch (requestError) {
        if (!ignore) setError(requestError.response?.data?.error?.message || 'Unable to load budgets.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [month, year, retry])

  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      const monthlyBudgets = await listBudgets({ month, year })
      const bounds = toLocalMonthBounds(year, month)
      const all = []
      let page = 1
      while (true) {
        const result = await listTransactions({ page, limit: 100, type: 'expense', ...bounds })
        all.push(...result.transactions)
        if (page >= result.pagination.totalPages) break
        page += 1
      }
      setBudgets(monthlyBudgets)
      setTransactions(all)
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to refresh budgets.')
    } finally {
      setLoading(false)
    }
  }

  const openCreate = () => {
    setEditing(null)
    setForm({ category: '', limitRupees: '' })
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (budget) => {
    setEditing(budget)
    setForm({ category: budget.category, limitRupees: paiseToRupees(budget.limitPaise) })
    setFormError('')
    setModalOpen(true)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (pending) return
    setFormError('')
    const limitPaise = rupeesToPaise(form.limitRupees)
    if (!form.category.trim()) return setFormError('Enter a category.')
    if (!limitPaise) return setFormError('Enter a positive budget limit with at most two decimal places.')
    setPending(true)
    try {
      const payload = { category: form.category.trim(), limitPaise }
      if (editing) await updateBudget(editing._id, payload)
      else await createBudget({ ...payload, month, year })
      setModalOpen(false)
      await refresh()
    } catch (requestError) {
      const apiError = requestError.response?.data?.error
      if (requestError.response?.status === 409) setFormError('A budget already exists for this category and month.')
      else setFormError(apiError?.message || 'Unable to save the budget.')
    } finally {
      setPending(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deletePending) return
    setDeletePending(true)
    setDeleteError('')
    try {
      await deleteBudget(deleteTarget._id)
      setDeleteTarget(null)
      await refresh()
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.error?.message || 'Unable to delete the budget.')
    } finally {
      setDeletePending(false)
    }
  }

  const monthName = new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date(year, month - 1, 1))
  let calculatedBudgets = []
  let calculationError = ''
  try {
    calculatedBudgets = budgets.map((budget) => {
      const actual = transactions
        .filter((item) => item.category === budget.category)
        .reduce((sum, item) => addSafePaise(sum, item.amountPaise), 0)
      return { ...budget, actual }
    })
  } catch (calculationFailure) {
    if (!(calculationFailure instanceof RangeError)) throw calculationFailure
    calculationError = 'Budget totals exceed the safe integer range and cannot be displayed.'
  }

  return (
    <div>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Plan with intention</p>
          <h1 className="page-title mt-2">Budgets</h1>
          <p className="page-description">{monthName} <span className="numeric">{year}</span> · {budgets.length} {budgets.length === 1 ? 'category' : 'categories'} planned.</p>
        </div>
        <button type="button" onClick={openCreate} className="button-primary self-start sm:self-auto">
          <Plus size={18} aria-hidden="true" /> Add budget
        </button>
      </header>

      <section className="surface-panel mt-7 grid gap-4 p-4 sm:grid-cols-[minmax(12rem,1fr)_minmax(8rem,0.65fr)] sm:p-5" aria-label="Budget period">
        <label htmlFor="budget-month" className="field-label">Month
          <select id="budget-month" value={month} onChange={(event) => setMonth(Number(event.target.value))} className="field-control">
            {monthOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label htmlFor="budget-year" className="field-label">Year
          <input id="budget-year" type="number" min="2000" max="2100" value={year} onChange={(event) => setYear(Number(event.target.value))} className="field-control numeric" />
        </label>
      </section>

      {error && (
        <div className="mt-5 space-y-3">
          <Alert>{error}</Alert>
          <button type="button" className="button-secondary" onClick={() => setRetry((value) => value + 1)}>Try again</button>
        </div>
      )}
      {loading ? <Loading label="Loading your budgets..." /> : error ? null : calculationError ? (
        <div className="mt-5"><Alert>{calculationError}</Alert></div>
      ) : (
        <section className="mt-5 grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-label="Monthly budgets">
          {calculatedBudgets.map((budget) => {
            const { actual } = budget
            const remaining = budget.limitPaise - actual
            const percentage = (actual / budget.limitPaise) * 100
            const status = percentage > 100 ? 'Over budget' : percentage >= 75 ? 'Approaching budget' : 'On track'
            const statusStyle = percentage > 100
              ? 'bg-expense/10 text-expense'
              : percentage >= 75
                ? 'bg-warning/10 text-warning'
                : 'bg-forest-soft text-forest'
            const progressStyle = percentage > 100 ? 'bg-expense' : percentage >= 75 ? 'bg-warning' : 'bg-forest'
            return (
              <article key={budget._id} className="surface-panel flex min-w-0 flex-col p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-[0.68rem] font-semibold ${statusStyle}`}>{status}</span>
                    <h2 className="mt-3 truncate font-display text-2xl font-medium capitalize text-ink">{budget.category}</h2>
                    <p className="mt-1 text-sm text-muted">Limit <span className="numeric">{formatCurrency(budget.limitPaise)}</span></p>
                  </div>
                  <div className="flex shrink-0">
                    <button type="button" onClick={() => openEdit(budget)} className="button-quiet size-10 p-0" aria-label={`Edit ${budget.category} budget`}>
                      <Edit3 size={17} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => { setDeleteError(''); setDeleteTarget(budget) }} className="button-quiet size-10 p-0 hover:text-danger" aria-label={`Delete ${budget.category} budget`}>
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div
                  className="mt-6 h-2 overflow-hidden rounded-full bg-surface-muted"
                  role="progressbar"
                  aria-label={`${budget.category} budget usage`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(percentage))}
                >
                  <div className={`h-full rounded-full ${progressStyle}`} style={{ width: `${Math.min(100, percentage)}%` }} />
                </div>
                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4 text-sm">
                  <div>
                    <p className="text-xs text-muted">Actual</p>
                    <p className="numeric mt-1 font-semibold text-ink">{formatCurrency(actual)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted">Remaining</p>
                    <p className={`numeric mt-1 font-semibold ${remaining < 0 ? 'text-expense' : 'text-ink'}`}>{formatCurrency(remaining)}</p>
                  </div>
                </div>
              </article>
            )
          })}
          {!budgets.length && (
            <div className="surface-panel col-span-full border-dashed shadow-none">
              <EmptyState title={`No budgets for ${monthName} ${year}`}>
                Create a monthly limit for a category to keep an eye on spending.
              </EmptyState>
            </div>
          )}
        </section>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit budget' : 'Add budget'} onClose={() => !pending && setModalOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Alert>{formError}</Alert>
          <label htmlFor="budget-category" className="block field-label">Category
            <input id="budget-category" autoFocus value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="field-control" placeholder="Food" />
          </label>
          <label htmlFor="budget-limit" className="block field-label">Monthly limit (₹)
            <input id="budget-limit" type="number" min="0.01" step="0.01" value={form.limitRupees} onChange={(event) => setForm({ ...form, limitRupees: event.target.value })} className="field-control numeric" />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} disabled={pending} className="button-secondary">Cancel</button>
            <button type="submit" disabled={pending} className="button-primary">
              {pending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deleteTarget)} title="Delete budget?" onClose={() => !deletePending && setDeleteTarget(null)}>
        <div className="space-y-4">
          <Alert>{deleteError}</Alert>
          <p className="text-sm leading-6 text-muted">
            This will permanently remove the <span className="font-semibold capitalize text-ink">{deleteTarget?.category}</span> budget for {monthName} {year}.
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setDeleteTarget(null)} disabled={deletePending} className="button-secondary">Cancel</button>
            <button type="button" onClick={confirmDelete} disabled={deletePending} className="button-danger">
              {deletePending ? 'Deleting...' : 'Delete budget'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
