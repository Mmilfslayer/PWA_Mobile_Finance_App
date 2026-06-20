import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import NewTripSheet from '../components/trips/NewTripSheet'
import { useData } from '../state/DataContext'
import { formatEGP } from '../lib/money'
import { formatCairo } from '../lib/date'

const STATUS_COLORS = {
  Waiting: 'var(--color-text-faint)',
  'In Process': 'var(--color-brass-bright)',
  Refunded: 'var(--color-positive-bright)',
}

export default function Trips() {
  const { trips } = useData()
  const navigate = useNavigate()
  const [formOpen, setFormOpen] = useState(false)

  const sorted = [...trips].sort((a, b) => new Date(b.startDate) - new Date(a.startDate))

  return (
    <div className="max-w-md mx-auto w-full">
      <PageHeader
        title="Work Trips"
        action={
          <button
            onClick={() => setFormOpen(true)}
            aria-label="New trip"
            className="p-2 rounded-full"
            style={{ background: 'var(--color-surface-raised)', color: 'var(--color-brass-bright)' }}
          >
            <Plus size={20} />
          </button>
        }
      />

      <div className="px-5 pt-4 pb-6 space-y-2.5">
        {sorted.length === 0 && (
          <p className="text-sm py-10 text-center" style={{ color: 'var(--color-text-faint)' }}>
            No trips yet. Tap + to start tracking one.
          </p>
        )}
        {sorted.map((trip) => (
          <button
            key={trip.id}
            onClick={() => navigate(`/trips/${trip.id}`)}
            className="w-full brass-edge rounded-2xl border px-4 py-4 text-left active:scale-[0.99] transition-transform"
            style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-medium truncate" style={{ color: 'var(--color-text)' }}>
                  {trip.title}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-faint)' }}>
                  {formatCairo(trip.startDate)} – {formatCairo(trip.endDate)} · {trip.days}d
                </p>
              </div>
              <span
                className="text-[10px] font-semibold px-2 py-1 rounded-full shrink-0"
                style={{ color: STATUS_COLORS[trip.status], background: 'var(--color-surface-raised)' }}
              >
                {trip.status.toUpperCase()}
              </span>
            </div>
            <p className="font-mono-num text-lg mt-2.5" style={{ color: 'var(--color-text)' }}>
              {formatEGP(trip.postedTotal || 0)}
            </p>
          </button>
        ))}
      </div>

      <NewTripSheet open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  )
}
