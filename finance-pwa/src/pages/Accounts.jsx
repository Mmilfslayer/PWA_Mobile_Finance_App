import { useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import AccountFormSheet from '../components/accounts/AccountFormSheet'
import { useData } from '../state/DataContext'
import { formatEGP } from '../lib/money'
import { computeNetWorth } from '../lib/selectors'

export default function Accounts() {
  const { accounts, archivedAccounts } = useData()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [showArchived, setShowArchived] = useState(false)

  const netWorth = computeNetWorth(accounts)

  function openNew() {
    setEditing(null)
    setFormOpen(true)
  }
  function openEdit(acc) {
    setEditing(acc)
    setFormOpen(true)
  }

  return (
    <div className="max-w-md mx-auto w-full">
      <PageHeader
        title="Accounts"
        subtitle={`Net worth ${formatEGP(netWorth)} EGP`}
        action={
          <button
            onClick={openNew}
            aria-label="New account"
            className="p-2 rounded-full"
            style={{ background: 'var(--color-surface-raised)', color: 'var(--color-brass-bright)' }}
          >
            <Plus size={20} />
          </button>
        }
      />

      <div className="px-5 pt-4 pb-6 space-y-2.5">
        {accounts.map((acc) => (
          <button
            key={acc.id}
            onClick={() => openEdit(acc)}
            className="w-full brass-edge flex items-center justify-between rounded-2xl border px-4 py-4 text-left active:scale-[0.99] transition-transform"
            style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div>
              <p className="text-[15px] font-medium" style={{ color: 'var(--color-text)' }}>
                {acc.name}
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-faint)' }}>
                {acc.type}
              </p>
            </div>
            <p className="font-mono-num text-lg" style={{ color: 'var(--color-text)' }}>
              {formatEGP(acc.balance)}
            </p>
          </button>
        ))}

        {archivedAccounts.length > 0 && (
          <div className="pt-4">
            <button
              onClick={() => setShowArchived((s) => !s)}
              className="text-xs font-medium"
              style={{ color: 'var(--color-text-faint)' }}
            >
              {showArchived ? 'Hide' : 'Show'} archived ({archivedAccounts.length})
            </button>
            {showArchived && (
              <div className="space-y-2.5 mt-3">
                {archivedAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    onClick={() => openEdit(acc)}
                    className="w-full flex items-center justify-between rounded-2xl border px-4 py-4 text-left opacity-60"
                    style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
                  >
                    <p className="text-[15px] font-medium" style={{ color: 'var(--color-text)' }}>
                      {acc.name}
                    </p>
                    <p className="font-mono-num text-sm" style={{ color: 'var(--color-text-muted)' }}>
                      {formatEGP(acc.balance)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <AccountFormSheet open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
    </div>
  )
}
