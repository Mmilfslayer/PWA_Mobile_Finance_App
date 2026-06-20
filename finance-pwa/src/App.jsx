import { Suspense, lazy } from 'react'
import { HashRouter, Routes, Route } from 'react-router-dom'
import { DataProvider } from './state/DataContext'
import TabBar from './components/layout/TabBar'
import QuickAddFab from './components/layout/QuickAddFab'
import SettingsLink from './components/layout/SettingsLink'
import Home from './pages/Home'
import Accounts from './pages/Accounts'
import Trips from './pages/Trips'

// Lazy-loaded: TripDetail/Settings are secondary screens, and Gold/Insights pull in
// recharts, the single largest dependency — splitting them keeps the initial bundle
// (and first paint on a phone) lean since most visits start on Home/Accounts/Trips.
const TripDetail = lazy(() => import('./pages/TripDetail'))
const Gold = lazy(() => import('./pages/Gold'))
const Insights = lazy(() => import('./pages/Insights'))
const Settings = lazy(() => import('./pages/Settings'))

function RouteFallback() {
  return (
    <div className="flex-1 flex items-center justify-center py-20">
      <p style={{ color: 'var(--color-text-faint)' }}>Loading…</p>
    </div>
  )
}

export default function App() {
  return (
    <DataProvider>
      <HashRouter>
        <div className="flex-1 flex flex-col pb-[calc(72px+env(safe-area-inset-bottom))]">
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/accounts" element={<Accounts />} />
              <Route path="/trips" element={<Trips />} />
              <Route path="/trips/:tripId" element={<TripDetail />} />
              <Route path="/gold" element={<Gold />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </Suspense>
        </div>
        <SettingsLink />
        <QuickAddFab />
        <TabBar />
      </HashRouter>
    </DataProvider>
  )
}
