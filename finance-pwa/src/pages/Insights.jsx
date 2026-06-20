import { useMemo, useState } from 'react'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line } from 'recharts'
import PageHeader from '../components/layout/PageHeader'
import { useData } from '../state/DataContext'
import { formatEGP, sumPiasters } from '../lib/money'
import {
  computeCategoryBreakdown,
  computeAccountSpending,
  computeMonthlyTrend,
  computeSavingsRate,
} from '../lib/selectors'
import { currentMonthRangeCairo, currentWeekRangeCairo, lastNDaysRangeCairo } from '../lib/date'

const RANGE_OPTIONS = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: '90d', label: '90 Days' },
  { key: 'all', label: 'All' },
]

const PALETTE = ['#C9A15F', '#E8C77E', '#8FBC8F', '#E0685C', '#9C9288', '#6B6258', '#A8D5A8', '#EB8478']

export default function Insights() {
  const { transactions, accounts } = useData()
  const [range, setRange] = useState('month')

  const dateRange = useMemo(() => {
    if (range === 'week') return currentWeekRangeCairo()
    if (range === 'month') return currentMonthRangeCairo()
    if (range === '90d') return lastNDaysRangeCairo(90)
    return null // 'all'
  }, [range])

  const expenseBreakdown = computeCategoryBreakdown(transactions, 'expense', dateRange || {})
  const incomeBreakdown = computeCategoryBreakdown(transactions, 'income', dateRange || {})
  const accountSpending = computeAccountSpending(transactions, accounts, dateRange || {})
  const monthlyTrend = computeMonthlyTrend(transactions, 6)

  const totalIncome = sumPiasters(incomeBreakdown.map((b) => b.amount))
  const totalExpenses = sumPiasters(expenseBreakdown.map((b) => b.amount))
  const savingsRate = computeSavingsRate(totalIncome, totalExpenses)
  const netCashFlow = totalIncome - totalExpenses

  const pieData = expenseBreakdown.slice(0, 6).map((c) => ({ name: c.category, value: c.amount }))

  return (
    <div className="max-w-md mx-auto w-full pb-6">
      <PageHeader title="Insights" subtitle="Trips are tracked separately and excluded here" />

      <div className="px-5 pt-4 space-y-6">
        {/* Range selector */}
        <div className="flex gap-2 overflow-x-auto scroll-hide">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              onClick={() => setRange(opt.key)}
              className="px-3.5 py-1.5 rounded-full text-xs font-medium shrink-0 border"
              style={{
                background: range === opt.key ? 'var(--color-brass)' : 'transparent',
                borderColor: range === opt.key ? 'var(--color-brass)' : 'var(--color-border)',
                color: range === opt.key ? 'var(--color-bg)' : 'var(--color-text-muted)',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Overview */}
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Income" value={totalIncome} color="var(--color-positive-bright)" />
          <Stat label="Expenses" value={totalExpenses} color="var(--color-negative-bright)" />
          <Stat label="Cash Flow" value={netCashFlow} color={netCashFlow >= 0 ? 'var(--color-positive-bright)' : 'var(--color-negative-bright)'} />
          <Stat label="Savings Rate" value={`${Math.round(savingsRate * 100)}%`} color="var(--color-brass-bright)" raw />
        </div>

        {/* Category pie */}
        {pieData.length > 0 && (
          <div className="rounded-2xl border p-4" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
            <p className="text-xs mb-3" style={{ color: 'var(--color-text-faint)' }}>
              Top Spending Categories
            </p>
            <div className="flex items-center gap-4">
              <ResponsiveContainer width={120} height={120}>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={32} outerRadius={56} strokeWidth={0}>
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-1.5 min-w-0">
                {pieData.map((d, i) => (
                  <div key={d.name} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                      <span className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                        {d.name}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs shrink-0" style={{ color: 'var(--color-text)' }}>
                      {formatEGP(d.value, { compact: true })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Monthly trend */}
        <div className="rounded-2xl border p-4" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
          <p className="text-xs mb-3" style={{ color: 'var(--color-text-faint)' }}>
            6-Month Trend
          </p>
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-soft)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'var(--color-text-faint)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: 'var(--color-text-faint)' }} axisLine={false} tickLine={false} width={40} />
              <Tooltip
                contentStyle={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', borderRadius: 12, fontSize: 11 }}
              />
              <Line type="monotone" dataKey="income" stroke="var(--color-positive-bright)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="expenses" stroke="var(--color-negative-bright)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Account spending */}
        {accountSpending.length > 0 && (
          <div className="rounded-2xl border p-4" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
            <p className="text-xs mb-3" style={{ color: 'var(--color-text-faint)' }}>
              Spending By Account
            </p>
            <ResponsiveContainer width="100%" height={Math.max(80, accountSpending.length * 36)}>
              <BarChart data={accountSpending} layout="vertical" margin={{ left: 0 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }} axisLine={false} tickLine={false} width={70} />
                <Tooltip
                  contentStyle={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', borderRadius: 12, fontSize: 11 }}
                />
                <Bar dataKey="amount" fill="var(--color-brass)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value, color, raw }) {
  return (
    <div className="rounded-2xl border px-4 py-3.5" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
      <p className="text-[11px]" style={{ color: 'var(--color-text-faint)' }}>
        {label}
      </p>
      <p className="font-mono-num text-base mt-1.5" style={{ color }}>
        {raw ? value : formatEGP(value)}
      </p>
    </div>
  )
}
