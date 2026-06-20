import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../state/DataContext'
import { formatEGP } from '../lib/money'
import {
  computeNetWorth,
  computeThisMonthSummary,
  computePendingReimbursements,
  groupRecentActivity,
} from '../lib/selectors'
import ActivityRow from '../components/layout/ActivityRow'
import TransactionSheet from '../components/transactions/TransactionSheet'

export default function Home() {
  const { accounts, transactions, transfers, trips, ready } = useData()
  const navigate = useNavigate()
  const [editingTxn, setEditingTxn] = useState(null)

  if (!ready) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p style={{ color: 'var(--color-text-faint)' }}>Loading…</p>
      </div>
    )
  }

  const netWorth = computeNetWorth(accounts)
  const monthSummary = computeThisMonthSummary(transactions)
  const pendingReimbursements = computePendingReimbursements(trips)
  const recent = groupRecentActivity({ transactions, transfers, trips, accounts, limit: 8 })

  return (
    <div className="px-5 pt-[calc(env(safe-area-inset-top)+18px)] pb-6 max-w-md mx-auto w-full">
      {/* Net Worth */}
      <div className="mb-1">
        <p className="text-xs font-medium tracking-wide" style={{ color: 'var(--color-text-faint)' }}>
          NET WORTH
        </p>
        <p className="font-mono-num font-medium text-4xl mt-1" style={{ color: 'var(--color-text)' }}>
          {formatEGP(netWorth)}
          <span className="text-base ml-1.5" style={{ color: 'var(--color-text-faint)' }}>
            EGP
          </span>
        </p>
      </div>

      {/* Quick Summary */}
      <div className="grid grid-cols-2 gap-3 mt-6">
        <SummaryCard label="This Month Income" value={monthSummary.income} positive />
        <SummaryCard label="This Month Expenses" value={monthSummary.expenses} negative />
        <SummaryCard label="Net Savings" value={monthSummary.net} positive={monthSummary.net >= 0} negative={monthSummary.net < 0} />
        <SummaryCard label="Pending Reimbursements" value={pendingReimbursements} onClick={() => navigate('/trips')} />
      </div>

      {/* Accounts */}
      <div className="mt-7">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg" style={{ color: 'var(--color-text)' }}>
            Accounts
          </h2>
          <button
            onClick={() => navigate('/accounts')}
            className="text-xs font-medium"
            style={{ color: 'var(--color-brass)' }}
          >
            View all
          </button>
        </div>
        <div className="flex gap-3 overflow-x-auto scroll-hide -mx-5 px-5 pb-1">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="brass-edge shrink-0 w-[150px] rounded-2xl border px-4 py-4"
              style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
            >
              <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                {acc.name}
              </p>
              <p className="font-mono-num text-lg mt-2" style={{ color: 'var(--color-text)' }}>
                {formatEGP(acc.balance, { compact: true })}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="mt-7">
        <h2 className="font-display text-lg mb-1" style={{ color: 'var(--color-text)' }}>
          Recent Activity
        </h2>
        {recent.length === 0 ? (
          <p className="text-sm py-8 text-center" style={{ color: 'var(--color-text-faint)' }}>
            Nothing yet. Tap + to add your first entry.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--color-border-soft)' }}>
            {recent.map((item) => (
              <ActivityRow
                key={`${item.kind}-${item.id}`}
                item={item}
                onClick={() => {
                  if (item.kind === 'transaction') setEditingTxn(item.raw)
                  else if (item.kind === 'trip') navigate(`/trips/${item.id}`)
                }}
              />
            ))}
          </div>
        )}
      </div>

      {editingTxn && (
        <TransactionSheet
          open={!!editingTxn}
          onClose={() => setEditingTxn(null)}
          type={editingTxn.type}
          editing={editingTxn}
        />
      )}
    </div>
  )
}

function SummaryCard({ label, value, positive, negative, onClick }) {
  const color = positive ? 'var(--color-positive-bright)' : negative ? 'var(--color-negative-bright)' : 'var(--color-text)'
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      className="rounded-2xl border px-4 py-3.5 text-left"
      style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
    >
      <p className="text-[11px] leading-tight" style={{ color: 'var(--color-text-faint)' }}>
        {label}
      </p>
      <p className="font-mono-num text-base mt-1.5" style={{ color }}>
        {formatEGP(value)}
      </p>
    </Tag>
  )
}
