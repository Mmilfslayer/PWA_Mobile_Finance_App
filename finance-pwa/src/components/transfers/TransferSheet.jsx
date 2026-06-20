import { useEffect, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import Sheet from '../layout/Sheet'
import AccountField from '../accounts/AccountField'
import AccountPickerSheet from '../accounts/AccountPickerSheet'
import AmountInput from '../transactions/AmountInput'
import { useData } from '../../state/DataContext'
import { toPiasters } from '../../lib/money'
import { todayCairoISO } from '../../lib/date'

export default function TransferSheet({ open, onClose }) {
  const { accounts, settings, createTransfer } = useData()
  const defaultId = settings.defaultTransactionAccountId || accounts[0]?.id

  const [fromId, setFromId] = useState(defaultId)
  const [toId, setToId] = useState(null)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayCairoISO())
  const [note, setNote] = useState('')
  const [pickerTarget, setPickerTarget] = useState(null) // 'from' | 'to' | null
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    /* eslint-disable react-hooks/set-state-in-effect -- resetting form state when the sheet opens fresh */
    setFromId(defaultId)
    setToId(null)
    setAmount('')
    setDate(todayCairoISO())
    setNote('')
    setError('')
    /* eslint-enable react-hooks/set-state-in-effect */
    // defaultId intentionally omitted: it's derived from settings/accounts which can
    // change for unrelated reasons while the sheet is open and shouldn't reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const fromAccount = accounts.find((a) => a.id === fromId)
  const toAccount = accounts.find((a) => a.id === toId)
  const canSave = parseFloat(amount) > 0 && fromId && toId && fromId !== toId

  async function handleSave() {
    if (fromId === toId) {
      setError('Source and destination must be different accounts.')
      return
    }
    const piasters = toPiasters(parseFloat(amount) || 0)
    if (piasters <= 0) return
    setSaving(true)
    try {
      await createTransfer({ fromAccountId: fromId, toAccountId: toId, amount: piasters, date, note })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Transfer">
        <div className="px-5 pb-6 space-y-3">
          <AccountField label="From" account={fromAccount} onTap={() => setPickerTarget('from')} />

          <div className="flex justify-center -my-1">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center"
              style={{ background: 'var(--color-surface-raised)' }}
            >
              <ArrowDown size={14} color="var(--color-brass)" />
            </div>
          </div>

          <AccountField label="To" account={toAccount} onTap={() => setPickerTarget('to')} />

          <div className="pt-1">
            <AmountInput label="Amount" value={amount} onChange={setAmount} />
          </div>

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

          {error && (
            <p className="text-xs px-1" style={{ color: 'var(--color-negative)' }}>
              {error}
            </p>
          )}

          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="w-full py-3.5 rounded-2xl text-sm font-semibold disabled:opacity-40"
            style={{ background: 'var(--color-brass)', color: 'var(--color-bg)' }}
          >
            Transfer
          </button>
        </div>
      </Sheet>

      <AccountPickerSheet
        open={pickerTarget === 'from'}
        onClose={() => setPickerTarget(null)}
        accounts={accounts}
        selectedId={fromId}
        onSelect={setFromId}
        title="From Account"
      />
      <AccountPickerSheet
        open={pickerTarget === 'to'}
        onClose={() => setPickerTarget(null)}
        accounts={accounts.filter((a) => a.id !== fromId)}
        selectedId={toId}
        onSelect={setToId}
        title="To Account"
      />
    </>
  )
}
