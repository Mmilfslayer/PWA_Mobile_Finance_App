import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Plane } from 'lucide-react'
import { formatEGP } from '../../lib/money'
import { formatCairoTime } from '../../lib/date'

export default function ActivityRow({ item, onClick }) {
  const { kind, title, subtitle, amount, sign, createdAt } = item

  let Icon = ArrowDownLeft
  let iconColor = 'var(--color-negative)'
  if (kind === 'transfer') {
    Icon = ArrowLeftRight
    iconColor = 'var(--color-brass)'
  } else if (kind === 'trip') {
    Icon = Plane
    iconColor = 'var(--color-brass)'
  } else if (sign > 0) {
    Icon = ArrowUpRight
    iconColor = 'var(--color-positive)'
  }

  const amountColor = sign > 0 ? 'var(--color-positive-bright)' : sign < 0 ? 'var(--color-text)' : 'var(--color-text-muted)'
  const amountPrefix = sign > 0 ? '+' : sign < 0 ? '−' : ''

  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 py-3 active:opacity-70 transition-opacity text-left"
    >
      <div
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
        style={{ background: 'var(--color-surface-raised)' }}
      >
        <Icon size={16} color={iconColor} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-medium truncate" style={{ color: 'var(--color-text)' }}>
          {title}
        </p>
        <p className="text-xs truncate" style={{ color: 'var(--color-text-faint)' }}>
          {subtitle} · {formatCairoTime(createdAt)}
        </p>
      </div>
      <span className="font-mono-num text-sm shrink-0" style={{ color: amountColor }}>
        {amountPrefix}
        {formatEGP(amount)}
      </span>
    </button>
  )
}
