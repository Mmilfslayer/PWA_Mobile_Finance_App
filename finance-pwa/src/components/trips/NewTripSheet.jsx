import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Sheet from '../layout/Sheet'
import AccountField from '../accounts/AccountField'
import AccountPickerSheet from '../accounts/AccountPickerSheet'
import { useData } from '../../state/DataContext'
import { todayCairoISO, daysInclusive } from '../../lib/date'

export default function NewTripSheet({ open, onClose }) {
  const { accounts, settings, createTrip } = useData()
  const navigate = useNavigate()

  const [title, setTitle] = useState('')
  const [startDate, setStartDate] = useState(todayCairoISO())
  const [endDate, setEndDate] = useState(todayCairoISO())
  const [accountId, setAccountId] = useState(settings.defaultTripAccountId)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    /* eslint-disable react-hooks/set-state-in-effect -- resetting form state when the sheet opens fresh */
    setTitle('')
    setStartDate(todayCairoISO())
    setEndDate(todayCairoISO())
    setAccountId(settings.defaultTripAccountId)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, settings.defaultTripAccountId])

  const selectedAccount = accounts.find((a) => a.id === accountId)
  const days = daysInclusive(startDate, endDate)
  const canSave = title.trim() && startDate && endDate && accountId && new Date(endDate) >= new Date(startDate)

  async function handleSave() {
    if (!canSave) return
    setSaving(true)
    try {
      const trip = await createTrip({ title: title.trim(), startDate, endDate, accountId })
      onClose()
      navigate(`/trips/${trip.id}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} title="New Trip">
        <div className="px-5 pb-6 space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
              Trip Title
            </label>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Alexandria Conference"
              className="w-full px-4 py-3.5 rounded-2xl border text-[15px] outline-none"
              style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-3.5 rounded-2xl border text-sm outline-none"
                style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-3.5 rounded-2xl border text-sm outline-none"
                style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
              />
            </div>
          </div>

          <p className="text-xs px-1" style={{ color: 'var(--color-text-faint)' }}>
            {days} day{days !== 1 ? 's' : ''}
          </p>

          <AccountField label="Funded From" account={selectedAccount} onTap={() => setPickerOpen(true)} />

          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="w-full py-3.5 rounded-2xl text-sm font-semibold disabled:opacity-40"
            style={{ background: 'var(--color-brass)', color: 'var(--color-bg)' }}
          >
            Create Trip
          </button>
        </div>
      </Sheet>

      <AccountPickerSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        accounts={accounts}
        selectedId={accountId}
        onSelect={setAccountId}
      />
    </>
  )
}
