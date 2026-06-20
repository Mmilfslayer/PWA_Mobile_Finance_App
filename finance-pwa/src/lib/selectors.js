import { sumPiasters } from './money'
import { currentMonthRangeCairo, isWithinRange, dayKeyCairo, monthKeyCairo } from './date'

/** Net Worth = sum of all (non-archived) account balances. Nothing else contributes. Per spec, this is the ONLY definition. */
export function computeNetWorth(accounts) {
  return sumPiasters(accounts.map((a) => a.balance))
}

export function computeThisMonthSummary(transactions) {
  const { start, end } = currentMonthRangeCairo()
  const inMonth = transactions.filter((t) => isWithinRange(t.date + 'T12:00:00', start, end))
  const income = sumPiasters(inMonth.filter((t) => t.type === 'income').map((t) => t.amount))
  const expenses = sumPiasters(inMonth.filter((t) => t.type === 'expense').map((t) => t.amount))
  return { income, expenses, net: income - expenses }
}

/** Trips are isolated from analytics per spec — never include trip entries in expense/category analytics. */
export function computePendingReimbursements(trips) {
  const pending = trips.filter((t) => t.status !== 'Refunded')
  return sumPiasters(pending.map((t) => t.postedTotal || 0))
}

export function groupRecentActivity({ transactions, transfers, trips, accounts, limit = 8 }) {
  const accountName = (id) => accounts.find((a) => a.id === id)?.name || 'Unknown'

  const txnItems = transactions.map((t) => ({
    kind: 'transaction',
    id: t.id,
    date: t.date,
    createdAt: t.createdAt,
    sortKey: t.createdAt,
    title: t.category,
    subtitle: accountName(t.accountId),
    amount: t.amount,
    sign: t.type === 'income' ? 1 : -1,
    raw: t,
  }))

  const transferItems = transfers.map((t) => ({
    kind: 'transfer',
    id: t.id,
    date: t.date,
    createdAt: t.createdAt,
    sortKey: t.createdAt,
    title: `${accountName(t.fromAccountId)} → ${accountName(t.toAccountId)}`,
    subtitle: 'Transfer',
    amount: t.amount,
    sign: 0,
    raw: t,
  }))

  const tripItems = trips.map((t) => ({
    kind: 'trip',
    id: t.id,
    date: t.startDate,
    createdAt: t.createdAt,
    sortKey: t.createdAt,
    title: t.title,
    subtitle: `Trip · ${t.status}`,
    amount: t.postedTotal || 0,
    sign: -1,
    raw: t,
  }))

  return [...txnItems, ...transferItems, ...tripItems]
    .sort((a, b) => new Date(b.sortKey) - new Date(a.sortKey))
    .slice(0, limit)
}

export function groupByDayCairo(items) {
  const groups = new Map()
  for (const item of items) {
    const key = dayKeyCairo(item.createdAt)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(item)
  }
  return [...groups.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
}

/** Category breakdown for analytics — EXCLUDES trip entries entirely, as required by spec. */
export function computeCategoryBreakdown(transactions, type, { start, end } = {}) {
  let filtered = transactions.filter((t) => t.type === type)
  if (start && end) {
    filtered = filtered.filter((t) => isWithinRange(t.date + 'T12:00:00', start, end))
  }
  const byCategory = new Map()
  for (const t of filtered) {
    byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount)
  }
  return [...byCategory.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
}

export function computeAccountSpending(transactions, accounts, { start, end } = {}) {
  let filtered = transactions.filter((t) => t.type === 'expense')
  if (start && end) {
    filtered = filtered.filter((t) => isWithinRange(t.date + 'T12:00:00', start, end))
  }
  const byAccount = new Map()
  for (const t of filtered) {
    byAccount.set(t.accountId, (byAccount.get(t.accountId) || 0) + t.amount)
  }
  return accounts
    .map((a) => ({ accountId: a.id, name: a.name, amount: byAccount.get(a.id) || 0 }))
    .filter((row) => row.amount > 0)
    .sort((a, b) => b.amount - a.amount)
}

export function computeMonthlyTrend(transactions, monthsBack = 6) {
  const now = new Date()
  const months = []
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    months.push(monthKeyCairo(d.toISOString()))
  }
  const byMonth = new Map(months.map((m) => [m, { income: 0, expenses: 0 }]))
  for (const t of transactions) {
    const key = monthKeyCairo(t.date + 'T12:00:00')
    if (!byMonth.has(key)) continue
    const bucket = byMonth.get(key)
    if (t.type === 'income') bucket.income += t.amount
    else bucket.expenses += t.amount
  }
  return months.map((m) => ({ month: m, ...byMonth.get(m) }))
}

export function computeSavingsRate(income, expenses) {
  if (income <= 0) return 0
  return Math.max(0, Math.min(1, (income - expenses) / income))
}
