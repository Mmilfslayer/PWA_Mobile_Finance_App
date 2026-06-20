import { NavLink } from 'react-router-dom'
import { Home, Wallet, Plane, Coins, BarChart3 } from 'lucide-react'

const TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/trips', label: 'Trips', icon: Plane },
  { to: '/gold', label: 'Gold', icon: Coins },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
]

export default function TabBar() {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t pb-[env(safe-area-inset-bottom)]"
      style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
    >
      <div className="max-w-md mx-auto grid grid-cols-5">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className="flex flex-col items-center justify-center gap-1 py-2.5"
          >
            {({ isActive }) => (
              <>
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.25 : 1.75}
                  color={isActive ? 'var(--color-brass-bright)' : 'var(--color-text-faint)'}
                />
                <span
                  className="text-[10px] font-medium tracking-wide"
                  style={{ color: isActive ? 'var(--color-brass-bright)' : 'var(--color-text-faint)' }}
                >
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
