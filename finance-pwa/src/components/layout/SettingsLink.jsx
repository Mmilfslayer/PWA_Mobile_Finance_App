import { useLocation, useNavigate } from 'react-router-dom'
import { Settings as SettingsIcon } from 'lucide-react'

export default function SettingsLink() {
  const location = useLocation()
  const navigate = useNavigate()
  const isSettings = location.pathname === '/settings'

  if (isSettings) return null

  return (
    <button
      onClick={() => navigate('/settings')}
      aria-label="Settings"
      className="fixed z-40 left-5 rounded-full flex items-center justify-center active:scale-95 transition-transform"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom) + 82px)',
        width: 42,
        height: 42,
        background: 'var(--color-surface-raised)',
        border: '1px solid var(--color-border)',
      }}
    >
      <SettingsIcon size={18} color="var(--color-text-muted)" />
    </button>
  )
}
