import { ChevronDown, Wallet } from 'lucide-react'
import { formatEGP } from '../../lib/money'

export default function AccountField({ label, account, onTap }) {
  return (
    <div>
      {label && (
        <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={onTap}
        className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border active:scale-[0.99] transition-transform"
        style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'var(--color-surface)' }}
          >
            <Wallet size={15} color="var(--color-brass)" />
          </div>
          <div className="min-w-0 text-left">
            <p className="text-[15px] font-medium truncate" style={{ color: 'var(--color-text)' }}>
              {account ? account.name : 'Select account'}
            </p>
            {account && (
              <p className="text-xs font-mono-num" style={{ color: 'var(--color-text-faint)' }}>
                {formatEGP(account.balance)}
              </p>
            )}
          </div>
        </div>
        <ChevronDown size={18} color="var(--color-text-faint)" />
      </button>
    </div>
  )
}
