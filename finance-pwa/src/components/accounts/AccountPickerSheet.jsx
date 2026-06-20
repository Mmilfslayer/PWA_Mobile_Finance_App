import { useMemo, useState } from 'react'
import { Search, Check } from 'lucide-react'
import Sheet from '../layout/Sheet'
import { formatEGP } from '../../lib/money'

export default function AccountPickerSheet({ open, onClose, accounts, selectedId, onSelect, title = 'Choose Account' }) {
  const [query, setQuery] = useState('')
  const showSearch = accounts.length > 8

  const filtered = useMemo(() => {
    if (!query.trim()) return accounts
    const q = query.trim().toLowerCase()
    return accounts.filter((a) => a.name.toLowerCase().includes(q))
  }, [accounts, query])

  function handleSelect(id) {
    onSelect(id)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {showSearch && (
        <div className="px-5 pb-3">
          <div
            className="flex items-center gap-2 rounded-xl px-3 py-2.5 border"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <Search size={16} color="var(--color-text-faint)" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search accounts"
              className="bg-transparent outline-none flex-1 text-sm"
              style={{ color: 'var(--color-text)' }}
            />
          </div>
        </div>
      )}
      <div className="px-3 pb-4">
        {filtered.length === 0 && (
          <p className="text-center text-sm py-8" style={{ color: 'var(--color-text-faint)' }}>
            No accounts match "{query}"
          </p>
        )}
        {filtered.map((acc) => {
          const isSelected = acc.id === selectedId
          return (
            <button
              key={acc.id}
              onClick={() => handleSelect(acc.id)}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-2xl text-left active:scale-[0.98] transition-transform"
              style={{
                background: isSelected ? 'var(--color-surface-raised)' : 'transparent',
              }}
            >
              <div className="min-w-0">
                <p className="text-[15px] font-medium truncate" style={{ color: 'var(--color-text)' }}>
                  {acc.name}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-faint)' }}>
                  {acc.type}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  {formatEGP(acc.balance)}
                </span>
                {isSelected && <Check size={18} color="var(--color-brass-bright)" />}
              </div>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
