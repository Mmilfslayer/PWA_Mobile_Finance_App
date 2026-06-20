import { useEffect, useState } from 'react'
import Sheet from '../layout/Sheet'
import AmountInput from '../transactions/AmountInput'
import { useData } from '../../state/DataContext'
import { toPiasters, toEGP, formatEGP } from '../../lib/money'
import { todayCairoISO } from '../../lib/date'

export default function TripEntrySheet({ open, onClose, tripId, category, days, editing = null }) {
  const { settings, addTripEntry, updateTripEntry, deleteTripEntry } = useData()
  const isAllowance = category === 'Travel Allowance'
  const allowancePerDay = settings.allowancePerDay || 5000
  const suggestedAllowance = allowancePerDay * (days || 1)

  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayCairoISO())
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    /* eslint-disable react-hooks/set-state-in-effect -- syncing form state to the `editing` prop on open */
    if (editing) {
      setAmount(String(toEGP(editing.amount)))
      setNote(editing.note || '')
      setDate(editing.date)
    } else {
      setAmount(isAllowance ? String(toEGP(suggestedAllowance)) : '')
      setNote(isAllowance ? `${days} day(s) × ${formatEGP(allowancePerDay)} EGP` : '')
      setDate(todayCairoISO())
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // category/days/allowancePerDay are fixed for the lifetime of one open sheet instance (set by the parent per-category), so they're intentionally omitted to avoid resetting user input mid-edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing])

  async function handleSave() {
    const piasters = toPiasters(parseFloat(amount) || 0)
    if (piasters <= 0) return
    setSaving(true)
    try {
      if (editing) {
        await updateTripEntry(editing.id, { amount: piasters, note, date })
      } else {
        await addTripEntry({ tripId, category, amount: piasters, note, date })
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!editing) return
    setSaving(true)
    try {
      await deleteTripEntry(editing.id)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const canSave = parseFloat(amount) > 0

  return (
    <Sheet open={open} onClose={onClose} title={`${editing ? 'Edit' : 'Add'} · ${category}`}>
      <div className="px-5 pb-6 space-y-4">
        <AmountInput label="Amount" value={amount} onChange={setAmount} autoFocus={!editing} />

        {isAllowance && !editing && (
          <p className="text-xs px-1" style={{ color: 'var(--color-brass)' }}>
            Suggested: {days} day{days !== 1 ? 's' : ''} × {formatEGP(allowancePerDay)} EGP = {formatEGP(suggestedAllowance)} EGP
          </p>
        )}

        <div>
          <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-4 py-3.5 rounded-2xl border text-[15px] outline-none"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
            Note (optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note"
            className="w-full px-4 py-3.5 rounded-2xl border text-[15px] outline-none"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
          />
        </div>

        <div className="flex gap-2 pt-1">
          {editing && (
            <button
              onClick={handleDelete}
              disabled={saving}
              className="px-5 py-3.5 rounded-2xl text-sm font-medium"
              style={{ color: 'var(--color-negative)', background: 'var(--color-surface-raised)' }}
            >
              Delete
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="flex-1 py-3.5 rounded-2xl text-sm font-semibold disabled:opacity-40"
            style={{ background: 'var(--color-brass)', color: 'var(--color-bg)' }}
          >
            {editing ? 'Save Changes' : 'Add Entry'}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
