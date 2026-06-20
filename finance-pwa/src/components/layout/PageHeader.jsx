import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

export default function PageHeader({ title, subtitle, back = false, action }) {
  const navigate = useNavigate()
  return (
    <header
      className="sticky top-0 z-30 px-5 pt-[calc(env(safe-area-inset-top)+14px)] pb-4 border-b backdrop-blur-md"
      style={{ background: 'rgba(21,18,15,0.85)', borderColor: 'var(--color-border-soft)' }}
    >
      <div className="flex items-center gap-2">
        {back && (
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="-ml-1.5 p-1.5 rounded-full"
            style={{ color: 'var(--color-text-muted)' }}
          >
            <ChevronLeft size={22} />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="font-display text-2xl leading-tight truncate" style={{ color: 'var(--color-text)' }}>
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
        {action}
      </div>
    </header>
  )
}
