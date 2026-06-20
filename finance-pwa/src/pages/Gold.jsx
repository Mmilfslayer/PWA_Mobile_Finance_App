import { useEffect, useRef, useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import PageHeader from '../components/layout/PageHeader'
import GoldLotSheet from '../components/gold/GoldLotSheet'
import { useData } from '../state/DataContext'
import { formatEGP, sumPiasters } from '../lib/money'
import { formatCairo, todayCairoISO, dayKeyCairo } from '../lib/date'
import { fetchGoldPriceEGP } from '../lib/goldApi'

export default function Gold() {
  const { goldLots, goldPriceHistory, settings, cacheGoldPrice } = useData()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const totalGrams = goldLots.reduce((sum, l) => sum + (l.grams || 0), 0)
  const latestPrice = [...goldPriceHistory].sort((a, b) => new Date(b.date) - new Date(a.date))[0]
  const currentValue = latestPrice ? Math.round(latestPrice.pricePerGramEGP * 100 * totalGrams) : 0
  const totalPaid = sumPiasters(goldLots.map((l) => Math.round((l.pricePerGramPaid || 0) * (l.grams || 0))))
  const gain = currentValue - totalPaid

  async function refreshPrice() {
    if (!settings.goldApiKey) {
      setError('Add your GoldAPI key in Settings to fetch live prices.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { pricePerGramEGP } = await fetchGoldPriceEGP(settings.goldApiKey)
      await cacheGoldPrice(pricePerGramEGP)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  // Fetch once per Cairo calendar day if we have a key and no price cached yet today.
  // Uses a ref guard so a successful fetch (which updates goldPriceHistory and re-runs
  // this effect) doesn't cause a refetch loop within the same render cycle.
  const hasAttemptedToday = useRef(false)
  useEffect(() => {
    if (!settings.goldApiKey) return
    const today = todayCairoISO()
    const hasToday = goldPriceHistory.some((p) => dayKeyCairo(p.date) === today)
    if (!hasToday && !hasAttemptedToday.current) {
      hasAttemptedToday.current = true
      refreshPrice()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.goldApiKey, goldPriceHistory])

  const chartData = [...goldPriceHistory]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(-30)
    .map((p) => ({
      date: formatCairo(p.date, 'd MMM'),
      price: p.pricePerGramEGP,
    }))

  const sortedLots = [...goldLots].sort((a, b) => new Date(b.date) - new Date(a.date))

  return (
    <div className="max-w-md mx-auto w-full pb-6">
      <PageHeader
        title="Gold"
        action={
          <button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
            aria-label="Log gold purchase"
            className="p-2 rounded-full"
            style={{ background: 'var(--color-surface-raised)', color: 'var(--color-brass-bright)' }}
          >
            <Plus size={20} />
          </button>
        }
      />

      <div className="px-5 pt-4 space-y-5">
        {/* Holdings summary */}
        <div className="brass-edge rounded-2xl border px-4 py-5" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
          <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
            Current Value
          </p>
          <p className="font-mono-num text-3xl mt-1" style={{ color: 'var(--color-text)' }}>
            {formatEGP(currentValue)}
            <span className="text-sm ml-1.5" style={{ color: 'var(--color-text-faint)' }}>
              EGP
            </span>
          </p>
          <div className="flex items-center justify-between mt-3">
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              {totalGrams.toFixed(2)}g held
              {latestPrice && ` · ${formatEGP(Math.round(latestPrice.pricePerGramEGP * 100))} EGP/g`}
            </p>
            {totalPaid > 0 && (
              <p className="font-mono-num text-xs" style={{ color: gain >= 0 ? 'var(--color-positive)' : 'var(--color-negative)' }}>
                {gain >= 0 ? '+' : '−'}
                {formatEGP(Math.abs(gain))}
              </p>
            )}
          </div>
        </div>

        <button
          onClick={refreshPrice}
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium"
          style={{ color: 'var(--color-brass)', background: 'var(--color-surface-raised)' }}
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Refreshing…' : 'Refresh Price'}
        </button>

        {error && (
          <p className="text-xs px-1" style={{ color: 'var(--color-negative)' }}>
            {error}
          </p>
        )}

        {/* Chart */}
        {chartData.length > 1 && (
          <div className="rounded-2xl border p-4" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
            <p className="text-xs mb-3" style={{ color: 'var(--color-text-faint)' }}>
              Price per gram (EGP)
            </p>
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-soft)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--color-text-faint)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--color-text-faint)' }} axisLine={false} tickLine={false} width={50} />
                <Tooltip
                  contentStyle={{ background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: 'var(--color-text-muted)' }}
                />
                <Line type="monotone" dataKey="price" stroke="var(--color-brass-bright)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Lots */}
        <div>
          <h2 className="font-display text-lg mb-2" style={{ color: 'var(--color-text)' }}>
            Holdings Log
          </h2>
          {sortedLots.length === 0 ? (
            <p className="text-sm py-6 text-center" style={{ color: 'var(--color-text-faint)' }}>
              No gold logged yet.
            </p>
          ) : (
            <div className="space-y-2">
              {sortedLots.map((lot) => (
                <button
                  key={lot.id}
                  onClick={() => {
                    setEditing(lot)
                    setFormOpen(true)
                  }}
                  className="w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-left"
                  style={{ background: 'var(--color-surface)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                      {lot.grams}g {lot.note && `· ${lot.note}`}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                      {formatCairo(lot.date)}
                    </p>
                  </div>
                  {lot.pricePerGramPaid > 0 && (
                    <span className="font-mono-num text-sm shrink-0" style={{ color: 'var(--color-text-muted)' }}>
                      {formatEGP(Math.round(lot.pricePerGramPaid * lot.grams))}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <GoldLotSheet open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
    </div>
  )
}
