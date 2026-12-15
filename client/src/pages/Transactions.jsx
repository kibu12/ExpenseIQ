import { useEffect, useRef, useState } from 'react'
import { Edit3, Plus, Trash2 } from 'lucide-react'
import { createTransaction, deleteTransaction, listTransactions, updateTransaction } from '../api/transactions'
import { Alert, Loading } from '../components/Feedback'
import Modal from '../components/Modal'
import { formatDate, toDateInput } from '../utils/date'
import { formatCurrency, rupeesToPaise } from '../utils/money'

const emptyForm = {
  title: '',
  amountRupees: '',
  type: 'expense',
  category: '',
  description: '',
  date: toDateInput(new Date()),
}

export default function Transactions() {
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [filters, setFilters] = useState({ type: '', category: '', startDate: '', endDate: '' })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [pending, setPending] = useState(false)
  const submitting = useRef(false)

  useEffect(() => {
    let ignore = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const params = { page, limit: 20 }
        if (filters.type) params.type = filters.type
        if (filters.category.trim()) params.category = filters.category.trim().toLowerCase()
        if (filters.startDate) params.startDate = new Date(`${filters.startDate}T00:00:00`).toISOString()
        if (filters.endDate) params.endDate = new Date(`${filters.endDate}T23:59:59.999`).toISOString()
        const data = await listTransactions(params)
        if (!ignore) {
          setItems(data.transactions)
          setPagination(data.pagination)
        }
      } catch (requestError) {
        if (!ignore) setError(requestError.response?.data?.error?.message || 'Unable to load transactions.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [page, filters])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (item) => {
    setEditing(item)
    setForm({
      title: item.title,
      amountRupees: (item.amountPaise / 100).toFixed(2),
      type: item.type,
      category: item.category,
      description: item.description || '',
      date: toDateInput(item.transactionDate),
    })
    setFormError('')
    setModalOpen(true)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (submitting.current) return
    setFormError('')
    const amountPaise = rupeesToPaise(form.amountRupees)
    if (!form.title.trim()) return setFormError('Enter a transaction title.')
    if (!amountPaise) return setFormError('Enter a positive amount with at most two decimal places.')
    if (!form.category.trim()) return setFormError('Enter a category.')
    submitting.current = true
    setPending(true)
    try {
      const payload = {
        title: form.title.trim(),
        amountPaise,
        type: form.type,
        category: form.category.trim(),
        description: form.description.trim() || undefined,
        transactionDate: form.date ? new Date(`${form.date}T12:00:00`).toISOString() : undefined,
      }
      if (editing) await updateTransaction(editing._id, payload)
      else await createTransaction(payload)
      setModalOpen(false)
      setPage(1)
      setFilters({ ...filters })
    } catch (requestError) {
      setFormError(requestError.response?.data?.error?.message || 'Unable to save the transaction.')
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return
    try {
      await deleteTransaction(item._id)
      setFilters({ ...filters })
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Unable to delete the transaction.')
    }
  }

  const inputClass = 'mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Transactions</h1>
          <p className="mt-1 text-sm text-slate-500">{pagination.total} records</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">
          <Plus size={18} /> <span className="hidden sm:inline">Add transaction</span>
        </button>
      </div>

      <div className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[150px_1fr_1fr_1fr]">
        <label className="text-xs font-medium text-slate-600">Type
          <select value={filters.type} onChange={(e) => { setPage(1); setFilters({ ...filters, type: e.target.value }) }} className={inputClass}>
            <option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option>
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">Category
          <input value={filters.category} onChange={(e) => { setPage(1); setFilters({ ...filters, category: e.target.value }) }} className={inputClass} placeholder="e.g. food" />
        </label>
        <label className="text-xs font-medium text-slate-600">From
          <input type="date" value={filters.startDate} onChange={(e) => { setPage(1); setFilters({ ...filters, startDate: e.target.value }) }} className={inputClass} />
        </label>
        <label className="text-xs font-medium text-slate-600">To
          <input type="date" value={filters.endDate} onChange={(e) => { setPage(1); setFilters({ ...filters, endDate: e.target.value }) }} className={inputClass} />
        </label>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {error && <div className="p-4"><Alert>{error}</Alert></div>}
        {loading ? <Loading /> : items.length ? (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div key={item._id} className="flex items-center gap-3 px-4 py-4 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{formatDate(item.transactionDate)} · <span className="capitalize">{item.category}</span></p>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-semibold ${item.type === 'income' ? 'text-emerald-700' : 'text-slate-950'}`}>
                    {item.type === 'income' ? '+' : '-'}{formatCurrency(item.amountPaise)}
                  </p>
                  <p className="mt-1 text-xs capitalize text-slate-500">{item.type}</p>
                </div>
                <button type="button" onClick={() => openEdit(item)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label={`Edit ${item.title}`}><Edit3 size={17} /></button>
                <button type="button" onClick={() => remove(item)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${item.title}`}><Trash2 size={17} /></button>
              </div>
            ))}
          </div>
        ) : <Empty label="No transactions match these filters" />}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40">Previous</button>
            <span className="text-sm text-slate-500">Page {pagination.page} of {pagination.totalPages}</span>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40">Next</button>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={editing ? 'Edit transaction' : 'Add transaction'} onClose={() => !pending && setModalOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Alert>{formError}</Alert>
          <label className="block text-sm font-medium text-slate-700">Title
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">Amount (₹)
              <input type="number" min="0.01" step="0.01" value={form.amountRupees} onChange={(e) => setForm({ ...form, amountRupees: e.target.value })} className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Type
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>
                <option value="expense">Expense</option><option value="income">Income</option>
              </select>
            </label>
          </div>
          <label className="block text-sm font-medium text-slate-700">Category
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} placeholder="Food" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Date
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-slate-700">Description
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputClass} min-h-20`} />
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

function Empty({ label }) {
  return <div className="flex min-h-48 items-center justify-center text-sm text-slate-500">{label}</div>
}
