import { useEffect, useRef, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Edit3, Plus, Trash2 } from 'lucide-react'
import { createTransaction, deleteTransaction, listTransactions, updateTransaction } from '../api/transactions'
import EmptyState from '../components/EmptyState'
import { Alert, Loading } from '../components/Feedback'
import Modal from '../components/Modal'
import { formatDate, toDateInput } from '../utils/date'
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../utils/money'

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
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deletePending, setDeletePending] = useState(false)
  const [deleteError, setDeleteError] = useState('')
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
  }, [page, filters, retry])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...emptyForm, date: toDateInput(new Date()) })
    setFormError('')
    setModalOpen(true)
  }

  const openEdit = (item) => {
    setEditing(item)
    setForm({
      title: item.title,
      amountRupees: paiseToRupees(item.amountPaise),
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

  const confirmDelete = async () => {
    if (!deleteTarget || deletePending) return
    setDeletePending(true)
    setDeleteError('')
    try {
      await deleteTransaction(deleteTarget._id)
      setDeleteTarget(null)
      setPage(1)
      setFilters({ ...filters })
    } catch (requestError) {
      setDeleteError(requestError.response?.data?.error?.message || 'Unable to delete the transaction.')
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <div>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Your activity</p>
          <h1 className="page-title mt-2">Transactions</h1>
          <p className="page-description">{pagination.total} records in your account.</p>
        </div>
        <button type="button" onClick={openCreate} className="button-primary self-start sm:self-auto">
          <Plus size={18} aria-hidden="true" /> Add transaction
        </button>
      </header>

      <section className="surface-panel mt-7 p-4 sm:p-5" aria-label="Filter transactions">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Find an entry</p>
            <h2 className="mt-1 text-sm font-semibold text-ink">Filters</h2>
          </div>
          <button
            type="button"
            className="button-quiet text-xs"
            onClick={() => {
              setPage(1)
              setFilters({ type: '', category: '', startDate: '', endDate: '' })
            }}
          >
            Clear filters
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="field-label">Type
            <select value={filters.type} onChange={(event) => { setPage(1); setFilters({ ...filters, type: event.target.value }) }} className="field-control">
              <option value="">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <label className="field-label">Category
            <input value={filters.category} onChange={(event) => { setPage(1); setFilters({ ...filters, category: event.target.value }) }} className="field-control" placeholder="e.g. food" />
          </label>
          <label className="field-label">From
            <input type="date" value={filters.startDate} onChange={(event) => { setPage(1); setFilters({ ...filters, startDate: event.target.value }) }} className="field-control numeric" />
          </label>
          <label className="field-label">To
            <input type="date" value={filters.endDate} onChange={(event) => { setPage(1); setFilters({ ...filters, endDate: event.target.value }) }} className="field-control numeric" />
          </label>
        </div>
      </section>

      {error && (
        <div className="mt-5 space-y-3">
          <Alert>{error}</Alert>
          <button type="button" className="button-secondary" onClick={() => setRetry((value) => value + 1)}>Try again</button>
        </div>
      )}
      <section className="surface-panel mt-5 overflow-hidden" aria-label="Transaction list">
        {loading ? <Loading label="Loading transactions..." /> : error ? null : items.length ? (
          <div className="divide-y divide-border" role="list">
            {items.map((item) => (
              <div key={item._id} role="listitem" className="flex min-w-0 items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${item.type === 'income' ? 'bg-forest-soft text-income' : 'bg-expense/10 text-expense'}`} aria-hidden="true">
                  {item.type === 'income' ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                  <p className="numeric mt-1 truncate text-[0.68rem] text-muted">{formatDate(item.transactionDate)}</p>
                  <div className="mt-1.5 flex min-w-0 items-center gap-2">
                    <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[0.65rem] font-medium capitalize text-secondary">{item.category}</span>
                    {item.description && <span className="truncate text-xs text-muted">{item.description}</span>}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className={`numeric text-sm font-semibold ${item.type === 'income' ? 'text-income' : 'text-ink'}`}>
                    {item.type === 'income' ? '+' : '-'}{formatCurrency(item.amountPaise)}
                  </p>
                  <p className="mt-1 text-xs capitalize text-muted">{item.type}</p>
                </div>
                <div className="ml-1 flex shrink-0 items-center">
                  <button type="button" onClick={() => openEdit(item)} className="button-quiet size-10 p-0" aria-label={`Edit ${item.title}`}>
                    <Edit3 size={17} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => { setDeleteError(''); setDeleteTarget(item) }} className="button-quiet size-10 p-0 hover:text-danger" aria-label={`Delete ${item.title}`}>
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No transactions match these filters">
            Try changing the filters or add a new transaction to get started.
          </EmptyState>
        )}
        {!error && !loading && pagination.totalPages > 1 && (
          <nav className="flex items-center justify-between gap-4 border-t border-border px-4 py-4 sm:px-6" aria-label="Transaction pages">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className="button-secondary">
              Previous
            </button>
            <span className="text-sm tabular-nums text-muted" aria-live="polite">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)} className="button-secondary">
              Next
            </button>
          </nav>
        )}
      </section>

      <Modal open={modalOpen} title={editing ? 'Edit transaction' : 'Add transaction'} onClose={() => !pending && setModalOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Alert>{formError}</Alert>
          <label htmlFor="transaction-title" className="block field-label">Title
            <input id="transaction-title" autoFocus value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="field-control" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label htmlFor="transaction-amount" className="block field-label">Amount (₹)
              <input id="transaction-amount" type="number" min="0.01" step="0.01" value={form.amountRupees} onChange={(event) => setForm({ ...form, amountRupees: event.target.value })} className="field-control numeric" />
            </label>
            <label htmlFor="transaction-type" className="block field-label">Type
              <select id="transaction-type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="field-control">
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>
          </div>
          <label htmlFor="transaction-category" className="block field-label">Category
            <input id="transaction-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="field-control" placeholder="Food" />
          </label>
          <label htmlFor="transaction-date" className="block field-label">Date
            <input id="transaction-date" type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="field-control numeric" />
          </label>
          <label htmlFor="transaction-description" className="block field-label">Description
            <textarea id="transaction-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="field-control min-h-24 resize-y" />
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} disabled={pending} className="button-secondary">Cancel</button>
            <button type="submit" disabled={pending} className="button-primary">
              {pending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deleteTarget)} title="Delete transaction?" onClose={() => !deletePending && setDeleteTarget(null)}>
        <div className="space-y-4">
          <Alert>{deleteError}</Alert>
          <p className="text-sm leading-6 text-muted">
            This will permanently remove <span className="font-semibold text-ink">{deleteTarget?.title}</span> from your records.
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setDeleteTarget(null)} disabled={deletePending} className="button-secondary">Cancel</button>
            <button type="button" onClick={confirmDelete} disabled={deletePending} className="button-danger">
              {deletePending ? 'Deleting...' : 'Delete transaction'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
