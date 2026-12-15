import { useEffect, useState } from 'react'
import { ArrowRight, Plus, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { listTransactions } from '../api/transactions'
import { listBudgets } from '../api/budgets'
import { Alert, Loading } from '../components/Feedback'
import { formatCurrency } from '../utils/money'
import { formatDate, toLocalMonthBounds } from '../utils/date'
import { calculateBudgetUtilisation } from '../utils/budget'

function sumTransactionAmounts(items) {
  return items.reduce((sum, item) => {
    const next = sum + item.amountPaise
    if (!Number.isSafeInteger(next)) {
      throw new RangeError('Dashboard totals exceed the safe integer range.')
    }
    return next
  }, 0)
}

export default function Dashboard() {
  const navigate = useNavigate()
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [transactions, setTransactions] = useState([])
  const [budgets, setBudgets] = useState([])

  useEffect(() => {
    let ignore = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const bounds = toLocalMonthBounds(year, month)
        const all = []
        let page = 1
        while (true) {
          const result = await listTransactions({ page, limit: 100, ...bounds })
          all.push(...result.transactions)
          if (page >= result.pagination.totalPages) break
          page += 1
        }
        const monthlyBudgets = await listBudgets({ month, year })
        if (!ignore) {
          setTransactions(all)
          setBudgets(monthlyBudgets)
        }
      } catch (requestError) {
        if (!ignore) setError(requestError.response?.data?.error?.message || 'Unable to load dashboard data.')
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    load()
    return () => { ignore = true }
  }, [year, month])

  if (loading) return <Loading label="Loading your monthly overview..." />
  if (error) return <Alert>{error}</Alert>

  const expenses = transactions.filter((item) => item.type === 'expense')
  const income = transactions.filter((item) => item.type === 'income')
  let budgetUtilisation, totalIncome, totalExpenses
  try {
    budgetUtilisation = calculateBudgetUtilisation(expenses, budgets)
    totalIncome = sumTransactionAmounts(income)
    totalExpenses = sumTransactionAmounts(expenses)
  } catch (calculationError) {
    if (!(calculationError instanceof RangeError)) throw calculationError
    return <Alert>Dashboard totals exceed the safe integer range and cannot be displayed.</Alert>
  }

  const budgetUsagePercentage = budgets.length
    ? `${Math.round(budgetUtilisation.percentage)}%`
    : 'No budget'

  const categoryTotals = expenses.reduce((groups, item) => {
    groups[item.category] = (groups[item.category] || 0) + item.amountPaise
    return groups
  }, {})
  const categoryData = Object.entries(categoryTotals)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)

  const chartData = Array.from({ length: new Date(year, month, 0).getDate() }, (_, index) => {
    const day = index + 1
    const daily = transactions.filter((item) => new Date(item.transactionDate).getDate() === day)
    return {
      day,
      income: daily.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amountPaise, 0) / 100,
      expense: daily.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amountPaise, 0) / 100,
    }
  }).filter((item) => item.income || item.expense)

  const budgetRows = budgets.map((budget) => {
    const actual = expenses
      .filter((item) => item.category === budget.category)
      .reduce((sum, item) => sum + item.amountPaise, 0)
    return { ...budget, actual }
  })

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(now)}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Dashboard</h1>
        </div>
        <button type="button" onClick={() => navigate('/transactions')}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          <Plus size={18} /> Add transaction
        </button>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Monthly summary">
        <Metric title="Income" value={formatCurrency(totalIncome)} icon={TrendingUp} tone="text-emerald-700 bg-emerald-50" />
        <Metric title="Expenses" value={formatCurrency(totalExpenses)} icon={TrendingDown} tone="text-red-700 bg-red-50" />
        <Metric title="Net balance" value={formatCurrency(totalIncome - totalExpenses)} icon={Wallet} tone="text-indigo-700 bg-indigo-50" />
        <Metric title="Budget utilisation" value={budgetUsagePercentage}
          icon={Wallet} tone="text-slate-700 bg-slate-100" />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-950">Income vs expenses</h2>
          {chartData.length ? (
            <div className="mt-5 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip formatter={(value) => `₹${Number(value).toFixed(2)}`} />
                  <Bar dataKey="income" fill="#10b981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="expense" fill="#6366f1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyChart />}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-950">Category spending</h2>
          {categoryData.length ? (
            <div className="mt-3 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2} fill="#6366f1" />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
              <p className="sr-only" aria-label="Category spending breakdown">
                {categoryData.map(({ name, value }) => (
                  <span key={name}>{name}: {formatCurrency(value)}. </span>
                ))}
              </p>
            </div>
          ) : <EmptyChart />}
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-950">Recent transactions</h2>
            <button type="button" onClick={() => navigate('/transactions')} className="flex items-center gap-1 text-sm font-medium text-indigo-700">
              View all <ArrowRight size={16} />
            </button>
          </div>
          {transactions.length ? (
            <div className="divide-y divide-slate-100">
              {transactions.slice(0, 6).map((item) => (
                <div key={item._id} className="flex items-center justify-between px-5 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{item.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{formatDate(item.transactionDate)} · {item.category}</p>
                  </div>
                  <p className={`text-sm font-semibold ${item.type === 'income' ? 'text-emerald-700' : 'text-slate-950'}`}>
                    {item.type === 'income' ? '+' : '-'}{formatCurrency(item.amountPaise)}
                  </p>
                </div>
              ))}
            </div>
          ) : <EmptyChart label="No transactions this month" />}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-950">Budget usage</h2>
          {budgetRows.length ? (
            <div className="mt-4 space-y-5">
              {budgetRows.slice(0, 5).map((budget) => (
                <div key={budget._id}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium capitalize text-slate-700">{budget.category}</span>
                    <span className="text-slate-500">{formatCurrency(budget.actual)} / {formatCurrency(budget.limitPaise)}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${budget.actual > budget.limitPaise ? 'bg-red-500' : 'bg-indigo-600'}`}
                      style={{ width: `${Math.min(100, (budget.actual / budget.limitPaise) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyChart label="No budgets this month" />}
        </div>
      </section>
    </div>
  )
}

function Metric({ title, value, icon: Icon, tone }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <span className={`rounded-lg p-2 ${tone}`}><Icon size={18} /></span>
      </div>
      <p className="mt-3 text-xl font-semibold tracking-tight text-slate-950">{value}</p>
    </div>
  )
}

function EmptyChart({ label = 'No activity to chart' }) {
  return <div className="flex min-h-40 items-center justify-center text-sm text-slate-500">{label}</div>
}
