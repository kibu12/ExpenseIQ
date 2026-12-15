import { useEffect, useState } from 'react'
import { ArrowRight, Plus, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { listBudgets } from '../api/budgets'
import { listTransactions } from '../api/transactions'
import EmptyState from '../components/EmptyState'
import { Alert, Loading } from '../components/Feedback'
import { addSafePaise, calculateBudgetUtilisation } from '../utils/budget'
import { formatDate, toLocalMonthBounds } from '../utils/date'
import { formatCurrency } from '../utils/money'

const chartColors = ['#15614b', '#b84434', '#b97a1e', '#548b78', '#8c8a75', '#6f6870']

export default function Dashboard() {
  const navigate = useNavigate()
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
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
  }, [year, month, retry])

  if (loading) return <Loading label="Loading your monthly overview..." />

  const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(now)
  if (error) {
    return (
      <section className="mx-auto max-w-3xl" aria-labelledby="dashboard-title">
        <p className="eyebrow">{monthLabel}</p>
        <h1 id="dashboard-title" className="page-title mt-2">Dashboard</h1>
        <div className="mt-7 space-y-4">
          <Alert>{error}</Alert>
          <button type="button" className="button-secondary" onClick={() => setRetry((value) => value + 1)}>
            Try again
          </button>
        </div>
      </section>
    )
  }

  const expenses = transactions.filter((item) => item.type === 'expense')
  const income = transactions.filter((item) => item.type === 'income')
  let budgetUtilisation
  let totalIncome
  let totalExpenses
  let categoryData
  let chartData
  let budgetRows
  try {
    budgetUtilisation = calculateBudgetUtilisation(expenses, budgets)
    totalIncome = income.reduce((sum, item) => addSafePaise(sum, item.amountPaise), 0)
    totalExpenses = expenses.reduce((sum, item) => addSafePaise(sum, item.amountPaise), 0)

    const categoryTotals = expenses.reduce((groups, item) => {
      groups.set(item.category, addSafePaise(groups.get(item.category) || 0, item.amountPaise))
      return groups
    }, new Map())
    categoryData = [...categoryTotals]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)

    const daysInMonth = new Date(year, month, 0).getDate()
    chartData = Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1
      const daily = transactions.filter((item) => new Date(item.transactionDate).getDate() === day)
      return {
        day,
        incomePaise: daily.filter((item) => item.type === 'income')
          .reduce((sum, item) => addSafePaise(sum, item.amountPaise), 0),
        expensePaise: daily.filter((item) => item.type === 'expense')
          .reduce((sum, item) => addSafePaise(sum, item.amountPaise), 0),
      }
    }).filter((item) => item.incomePaise || item.expensePaise)

    budgetRows = budgets.map((budget) => {
      const actual = expenses
        .filter((item) => item.category === budget.category)
        .reduce((sum, item) => addSafePaise(sum, item.amountPaise), 0)
      return { ...budget, actual }
    })
  } catch (calculationError) {
    if (!(calculationError instanceof RangeError)) throw calculationError
    return (
      <section className="mx-auto max-w-3xl" aria-labelledby="dashboard-title">
        <p className="eyebrow">{monthLabel}</p>
        <h1 id="dashboard-title" className="page-title mt-2">Dashboard</h1>
        <div className="mt-7">
          <Alert>Dashboard totals exceed the safe integer range and cannot be displayed.</Alert>
        </div>
      </section>
    )
  }

  const netBalance = totalIncome - totalExpenses
  const budgetUsage = budgets.length
    ? `${Math.round(budgetUtilisation.percentage)}%`
    : 'No budget'

  return (
    <div className="space-y-7 sm:space-y-9">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between" aria-labelledby="dashboard-title">
        <div>
          <p className="eyebrow">{monthLabel}</p>
          <h1 id="dashboard-title" className="page-title mt-2">Dashboard</h1>
          <p className="page-description">A thoughtful look at what came in, what went out, and what you planned.</p>
        </div>
        <button type="button" onClick={() => navigate('/transactions')} className="button-primary self-start sm:self-auto">
          <Plus size={18} aria-hidden="true" />
          Add transaction
        </button>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Monthly summary">
        <Metric title="Income" value={formatCurrency(totalIncome)} icon={TrendingUp} tone="income" />
        <Metric title="Expenses" value={formatCurrency(totalExpenses)} icon={TrendingDown} tone="expense" />
        <Metric title="Net balance" value={formatCurrency(netBalance)} icon={Wallet} tone="forest" />
        <Metric title="Budget utilisation" value={budgetUsage} icon={Wallet} tone="neutral" />
      </section>

      <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(21rem,0.85fr)]">
        <article className="surface-panel min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Month to date</p>
              <h2 className="mt-1 font-display text-2xl font-medium text-ink">Income vs expenses</h2>
            </div>
            <p className="text-xs text-muted">Daily totals · ₹</p>
          </div>
          {chartData.length ? (
            <div>
              <div className="mt-5 h-72 min-w-0" role="img" aria-label="Daily income and expense chart for the current month">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 6, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke="#e5e3dc" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#71717a', fontFamily: 'JetBrains Mono, monospace' }} tickLine={false} axisLine={false} />
                    <YAxis
                      width={76}
                      tick={{ fontSize: 10, fill: '#71717a', fontFamily: 'JetBrains Mono, monospace' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(value) => formatCurrency(Math.round(value))}
                    />
                    <Tooltip
                      cursor={{ fill: '#f1efea' }}
                      contentStyle={{ fontFamily: 'JetBrains Mono, monospace', borderColor: '#e5e3dc' }}
                      formatter={(value, key) => [
                        formatCurrency(value),
                        key === 'incomePaise' ? 'Income' : 'Expenses',
                      ]}
                      labelFormatter={(day) => `${monthLabel.split(' ')[0]} ${day}`}
                    />
                    <Bar dataKey="incomePaise" fill="#15614b" radius={[4, 4, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="expensePaise" fill="#b84434" radius={[4, 4, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-muted" aria-label="Chart legend">
                <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-income" aria-hidden="true" />Income</span>
                <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-expense" aria-hidden="true" />Expenses</span>
              </div>
            </div>
          ) : (
            <EmptyState title="No activity to chart">Transactions recorded this month will appear here.</EmptyState>
          )}
        </article>

        <article className="surface-panel min-w-0 p-5 sm:p-6">
          <p className="eyebrow">Where it went</p>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink">Category spending</h2>
          {categoryData.length ? (
            <div className="mt-4 grid min-w-0 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(8.5rem,0.8fr)] xl:grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_minmax(8.5rem,0.8fr)]">
              <div className="h-52 min-w-0" role="img" aria-label="Category spending chart">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={82}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {categoryData.map((item, index) => (
                        <Cell key={item.name} fill={chartColors[index % chartColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ fontFamily: 'JetBrains Mono, monospace', borderColor: '#e5e3dc' }}
                      formatter={(value) => formatCurrency(value)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-3" aria-label="Category spending breakdown">
                {categoryData.map(({ name, value }, index) => (
                  <li key={name} className="flex min-w-0 items-center gap-2.5">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm capitalize text-muted">{name}: </span>
                    <span className="numeric shrink-0 text-sm font-medium text-ink">{formatCurrency(value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState title="No spending to show">Expense categories will appear here after you add transactions.</EmptyState>
          )}
        </article>
      </section>

      <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(21rem,0.85fr)]">
        <article className="surface-panel min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-5 sm:px-6">
            <div>
              <p className="eyebrow">Latest entries</p>
              <h2 className="mt-1 font-display text-2xl font-medium text-ink">Recent transactions</h2>
            </div>
            <button type="button" onClick={() => navigate('/transactions')} className="button-quiet shrink-0">
              View all <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          {transactions.length ? (
            <div className="divide-y divide-border">
              {transactions.slice(0, 6).map((item) => (
                <div key={item._id} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                    <p className="numeric mt-1 truncate text-[0.68rem] text-muted">{formatDate(item.transactionDate)} <span aria-hidden="true">·</span> <span className="font-sans capitalize">{item.category}</span></p>
                  </div>
                  <p className={`numeric shrink-0 text-sm font-semibold ${item.type === 'income' ? 'text-income' : 'text-ink'}`}>
                    {item.type === 'income' ? '+' : '-'}{formatCurrency(item.amountPaise)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No transactions this month"
              action={<button type="button" onClick={() => navigate('/transactions')} className="button-secondary"><Plus size={16} aria-hidden="true" /> Add a transaction</button>}
            />
          )}
        </article>

        <article className="surface-panel min-w-0 p-5 sm:p-6">
          <p className="eyebrow">Monthly plan</p>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink">Budget usage</h2>
          {budgetRows.length ? (
            <div className="mt-6 space-y-6">
              {budgetRows.slice(0, 5).map((budget) => {
                const percent = (budget.actual / budget.limitPaise) * 100
                const status = percent > 100 ? 'Over budget' : percent >= 75 ? 'Approaching budget' : 'On track'
                const color = percent > 100 ? 'bg-expense' : percent >= 75 ? 'bg-warning' : 'bg-forest'
                return (
                  <div key={budget._id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium capitalize text-ink">{budget.category}</span>
                      <span className="numeric shrink-0 text-xs text-muted">
                        {formatCurrency(budget.actual)} / {formatCurrency(budget.limitPaise)}
                      </span>
                    </div>
                    <div
                      className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted"
                      role="progressbar"
                      aria-label={`${budget.category} budget usage`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.min(100, Math.round(percent))}
                    >
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(100, percent)}%` }} />
                    </div>
                    <p className={`numeric mt-1.5 text-[0.65rem] ${percent > 100 ? 'text-expense' : percent >= 75 ? 'text-warning' : 'text-muted'}`}>
                      {status}
                    </p>
                  </div>
                )
              })}
            </div>
          ) : (
            <EmptyState
              title="No budgets this month"
              action={<button type="button" onClick={() => navigate('/budgets')} className="button-secondary">Explore budgets <ArrowRight size={16} aria-hidden="true" /></button>}
            />
          )}
        </article>
      </section>
    </div>
  )
}

function Metric({ title, value, icon: Icon, tone }) {
  const tones = {
    income: 'bg-forest-soft text-income',
    expense: 'bg-expense/10 text-expense',
    forest: 'bg-forest-soft text-forest',
    neutral: 'bg-surface-muted text-muted',
  }
  return (
    <article className="surface-panel p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{title}</p>
        <span className={`flex size-10 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
        </span>
      </div>
      <p className="numeric mt-5 text-2xl font-semibold tracking-tight text-ink sm:text-[1.7rem]">{value}</p>
    </article>
  )
}
