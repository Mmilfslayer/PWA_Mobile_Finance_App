import { useEffect, useState } from 'react'
import Sheet from '../layout/Sheet'
import AccountField from '../accounts/AccountField'
import AccountPickerSheet from '../accounts/AccountPickerSheet'
import AmountInput from '../transactions/AmountInput'
import { useData } from '../../state/DataContext'
import { toPiasters, toEGP } from '../../lib/money'
import { todayCairoISO } from '../../lib/date'

export default function ReimbursementSheet({ open, onClose, trip }) {
  const { accounts, setTripReimbursement } = useData()
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState(null)
  const [date, setDate] = useState(todayCairoISO())
  const [pickerOpen, setPickerOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !trip) return
    /* eslint-disable react-hooks/set-state-in-effect -- syncing form state to the `trip` prop on open */
    setAmount(trip.reimbursedAmount ? String(toEGP(trip.reimbursedAmount)) : String(toEGP(trip.postedTotal || 0)))
    setAccountId(trip.reimbursedAccountId || trip.accountId)
    setDate(trip.reimbursedDate || todayCairoISO())
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, trip])

  const selectedAccount = accounts.find((a) => a.id === accountId)
  const canSave = parseFloat(amount) > 0 && accountId

  async function handleSave() {
    if (!canSave) return
    setSaving(true)
    try {
      await setTripReimbursement(trip.id, { amount: toPiasters(parseFloat(amount) || 0), accountId, date })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Mark as Refunded">
        <div className="px-5 pb-6 space-y-4">
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            Record the amount your employer reimbursed and which account it landed in. This credits the account — it doesn't affect expense analytics.
          </p>

          <AmountInput label="Reimbursed Amount" value={amount} onChange={setAmount} autoFocus />

          <AccountField label="Credited To" account={selectedAccount} onTap={() => setPickerOpen(true)} />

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

          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="w-full py-3.5 rounded-2xl text-sm font-semibold disabled:opacity-40"
            style={{ background: 'var(--color-brass)', color: 'var(--color-bg)' }}
          >
            Confirm Reimbursement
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
