import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import TripEntrySheet from '../components/trips/TripEntrySheet'
import ReimbursementSheet from '../components/trips/ReimbursementSheet'
import { useData } from '../state/DataContext'
import { formatEGP, sumPiasters } from '../lib/money'
import { formatCairo } from '../lib/date'

const STATUS_COLORS = {
  Waiting: 'var(--color-text-faint)',
  'In Process': 'var(--color-brass-bright)',
  Refunded: 'var(--color-positive-bright)',
}

export default function TripDetail() {
  const { tripId } = useParams()
  const navigate = useNavigate()
  const { trips, tripEntries, tripCategories, tripStatuses, accounts, setTripStatus, deleteTrip } = useData()
  const [entrySheet, setEntrySheet] = useState(null) // { category, editing } | null
  const [reimburseOpen, setReimburseOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const trip = trips.find((t) => t.id === tripId)

  if (!trip) {
    return (
      <div className="max-w-md mx-auto w-full">
        <PageHeader title="Trip" back />
        <p className="px-5 py-10 text-center text-sm" style={{ color: 'var(--color-text-faint)' }}>
          Trip not found.
        </p>
      </div>
    )
  }

  const entries = tripEntries.filter((e) => e.tripId === trip.id)
  const account = accounts.find((a) => a.id === trip.accountId)
  const reimbursedAccount = accounts.find((a) => a.id === trip.reimbursedAccountId)

  async function handleDeleteTrip() {
    await deleteTrip(trip.id)
    navigate('/trips')
  }

  return (
    <div className="max-w-md mx-auto w-full pb-10">
      <PageHeader
        title={trip.title}
        subtitle={`${formatCairo(trip.startDate)} – ${formatCairo(trip.endDate)} · ${trip.days} day${trip.days !== 1 ? 's' : ''}`}
        back
      />

      <div className="px-5 pt-4 space-y-5">
        {/* Status + Total */}
        <div className="brass-edge rounded-2xl border px-4 py-4" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)' }}>
          <div className="flex items-center justify-between">
            <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
              Trip Total
            </p>
            <div className="flex gap-1.5">
              {tripStatuses.map((s) => (
                <button
                  key={s}
                  onClick={() => (s === 'Refunded' ? setReimburseOpen(true) : setTripStatus(trip.id, s))}
                  className="text-[10px] font-semibold px-2 py-1 rounded-full"
                  style={{
                    color: trip.status === s ? 'var(--color-bg)' : STATUS_COLORS[s],
                    background: trip.status === s ? STATUS_COLORS[s] : 'var(--color-surface-raised)',
                  }}
                >
                  {s.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <p className="font-mono-num text-3xl mt-2" style={{ color: 'var(--color-text)' }}>
            {formatEGP(trip.postedTotal || 0)}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--color-text-faint)' }}>
            Funded from {account?.name || 'Unknown account'}
          </p>
          {trip.status === 'Refunded' && (
            <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--color-border-soft)' }}>
              <div className="flex items-center justify-between">
                <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                  Reimbursed {formatCairo(trip.reimbursedDate)} to {reimbursedAccount?.name}
                </p>
                <button onClick={() => setReimburseOpen(true)} style={{ color: 'var(--color-brass)' }}>
                  <Pencil size={14} />
                </button>
              </div>
              <p className="font-mono-num text-lg mt-1" style={{ color: 'var(--color-positive-bright)' }}>
                +{formatEGP(trip.reimbursedAmount)}
              </p>
            </div>
          )}
        </div>

        {/* Categories */}
        {tripCategories.map((category) => {
          const catEntries = entries.filter((e) => e.category === category)
          const catTotal = sumPiasters(catEntries.map((e) => e.amount))
          return (
            <div key={category}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium" style={{ color: 'var(--color-text)' }}>
                  {category}
                </h3>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-sm" style={{ color: 'var(--color-text-muted)' }}>
                    {formatEGP(catTotal)}
                  </span>
                  <button
                    onClick={() => setEntrySheet({ category, editing: null })}
                    aria-label={`Add ${category} entry`}
                    style={{ color: 'var(--color-brass)' }}
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>
              {catEntries.length === 0 ? (
                <p className="text-xs py-2" style={{ color: 'var(--color-text-faint)' }}>
                  No entries yet
                </p>
              ) : (
                <div className="space-y-1.5">
                  {catEntries.map((e) => (
                    <button
                      key={e.id}
                      onClick={() => setEntrySheet({ category, editing: e })}
                      className="w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left"
                      style={{ background: 'var(--color-surface)' }}
                    >
                      <div className="min-w-0">
                        <p className="text-sm truncate" style={{ color: 'var(--color-text)' }}>
                          {e.note || category}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--color-text-faint)' }}>
                          {formatCairo(e.date)}
                        </p>
                      </div>
                      <span className="font-mono-num text-sm shrink-0" style={{ color: 'var(--color-text)' }}>
                        {formatEGP(e.amount)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}

        {/* Danger zone */}
        <div className="pt-4">
          {confirmDelete ? (
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmDelete(false)}
                className="flex-1 py-3 rounded-2xl text-sm font-medium"
                style={{ color: 'var(--color-text-muted)', background: 'var(--color-surface-raised)' }}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteTrip}
                className="flex-1 py-3 rounded-2xl text-sm font-medium"
                style={{ color: 'white', background: 'var(--color-negative)' }}
              >
                Confirm Delete
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="w-full flex items-center justify-center gap-1.5 py-3 rounded-2xl text-sm font-medium"
              style={{ color: 'var(--color-negative)', background: 'var(--color-surface-raised)' }}
            >
              <Trash2 size={15} /> Delete Trip
            </button>
          )}
        </div>
      </div>

      {entrySheet && (
        <TripEntrySheet
          open={!!entrySheet}
          onClose={() => setEntrySheet(null)}
          tripId={trip.id}
          category={entrySheet.category}
          days={trip.days}
          editing={entrySheet.editing}
        />
      )}
      <ReimbursementSheet open={reimburseOpen} onClose={() => setReimburseOpen(false)} trip={trip} />
    </div>
  )
}
