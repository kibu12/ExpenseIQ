import { useEffect, useState } from 'react'
import { Edit3, Plus, Trash2 } from 'lucide-react'
import { createBudget, deleteBudget, listBudgets, updateBudget } from '../api/budgets'
import { listTransactions } from '../api/transactions'
import { Alert, Loading } from '../components/Feedback'
import Modal from '../components/Modal'
import { formatCurrency, rupeesToPaise } from '../utils/money'
import { toLocalMonthBounds } from '../utils/date'
import { addSafePaise } from '../utils/budget'

export default function Budgets() {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [budgets, setBudgets] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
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
  }, [month, year])

  const refresh = async () => {
    setLoading(true)
    setError('')
    try {
      const monthlyBudgets = await listBudgets({ month, year })
      setBudgets(monthlyBudgets)
      const bounds = toLocalMonthBounds(year, month)
      const all = []
      let page = 1
      while (true) {
        const result = await listTransactions({ page, limit: 100, type: 'expense', ...bounds })
        all.push(...result.transactions)
        if (page >= result.pagination.totalPages) break
        page += 1
      }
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
    setForm({ category: budget.category, limitRupees: (budget.limitPaise / 100).toFixed(2) })
    setFormError('')
    setModalOpen(true)
  }

  const submit = async (event) => {
    event.preventDefault()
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

  const remove = async (budget) => {
    if (!window.confirm(`Delete the ${budget.category} budget?`)) return
    try {
      await deleteBudget(budget._id)
      await refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to delete the budget.')
    }
  }

  const monthName = new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date(year, month - 1, 1))
  const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
  let calculatedBudgets = []
  let calculationError = ''
  try {
    calculatedBudgets = budgets.map((budget) => {
      const actual = transactions
        .filter((item) => item.category === budget.category)
        .reduce((sum, item) => addSafePaise(sum, item.amountPaise), 0)
      return { ...budget, actual }
    })
  } catch (error) {
    if (!(error instanceof RangeError)) throw error
    calculationError = 'Budget totals exceed the safe integer range and cannot be displayed.'
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Budgets</h1>
          <p className="mt-1 text-sm text-slate-500">{monthName} {year}</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">
          <Plus size={18} /> Add budget
        </button>
      </div>

      <div className="mt-6 flex gap-3">
        <label className="text-xs font-medium text-slate-600">Month
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={inputClass}>
            {Array.from({ length: 12 }, (_, index) => (
              <option key={index + 1} value={index + 1}>{new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(new Date(2026, index, 1))}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">Year
          <input type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(Number(e.target.value))} className={inputClass} />
        </label>
      </div>

      {error && <div className="mt-5"><Alert>{error}</Alert></div>}
      {loading ? <Loading /> : calculationError ? (
        <div className="mt-5"><Alert>{calculationError}</Alert></div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {calculatedBudgets.map((budget) => {
            const { actual } = budget
            const remaining = budget.limitPaise - actual
            const progress = Math.min(100, (actual / budget.limitPaise) * 100)
            return (
              <article key={budget._id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-base font-semibold capitalize text-slate-950">{budget.category}</h2>
                    <p className="mt-1 text-sm text-slate-500">Limit {formatCurrency(budget.limitPaise)}</p>
                  </div>
                  <div className="flex">
                    <button type="button" onClick={() => openEdit(budget)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`Edit ${budget.category} budget`}><Edit3 size={17} /></button>
                    <button type="button" onClick={() => remove(budget)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${budget.category} budget`}><Trash2 size={17} /></button>
                  </div>
                </div>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${actual > budget.limitPaise ? 'bg-red-500' : 'bg-indigo-600'}`} style={{ width: `${progress}%` }} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div><p className="text-slate-500">Actual</p><p className="mt-1 font-semibold text-slate-900">{formatCurrency(actual)}</p></div>
                  <div className="text-right"><p className="text-slate-500">Remaining</p><p className={`mt-1 font-semibold ${remaining < 0 ? 'text-red-600' : 'text-slate-900'}`}>{formatCurrency(remaining)}</p></div>
                </div>
              </article>
            )
          })}
          {!budgets.length && (
            <div className="col-span-full flex min-h-48 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-sm text-slate-500">
              No budgets for {monthName} {year}
            </div>
          )}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Edit budget' : 'Add budget'} onClose={() => !pending && setModalOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Alert>{formError}</Alert>
          <label className="block text-sm font-medium text-slate-700">Category
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} placeholder="Food" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Monthly limit (₹)
            <input type="number" min="0.01" step="0.01" value={form.limitRupees} onChange={(e) => setForm({ ...form, limitRupees: e.target.value })} className={inputClass} />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} disabled={pending} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium">Cancel</button>
            <button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
              {pending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
