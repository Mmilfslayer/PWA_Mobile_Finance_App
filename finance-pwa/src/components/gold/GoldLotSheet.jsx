import { useEffect, useState } from 'react'
import Sheet from '../layout/Sheet'
import { useData } from '../../state/DataContext'
import { toPiasters, toEGP } from '../../lib/money'
import { todayCairoISO } from '../../lib/date'

export default function GoldLotSheet({ open, onClose, editing = null }) {
  const { addGoldLot, updateGoldLot, deleteGoldLot } = useData()
  const [grams, setGrams] = useState('')
  const [pricePerGram, setPricePerGram] = useState('')
  const [date, setDate] = useState(todayCairoISO())
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    /* eslint-disable react-hooks/set-state-in-effect -- syncing form state to the `editing` prop on open */
    if (editing) {
      setGrams(String(editing.grams))
      setPricePerGram(String(toEGP(editing.pricePerGramPaid)))
      setDate(editing.date)
      setNote(editing.note || '')
    } else {
      setGrams('')
      setPricePerGram('')
      setDate(todayCairoISO())
      setNote('')
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, editing])

  const canSave = parseFloat(grams) > 0

  async function handleSave() {
    if (!canSave) return
    setSaving(true)
    try {
      const payload = {
        grams: parseFloat(grams),
        pricePerGramPaid: toPiasters(parseFloat(pricePerGram) || 0),
        date,
        note,
      }
      if (editing) await updateGoldLot(editing.id, payload)
      else await addGoldLot(payload)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!editing) return
    setSaving(true)
    try {
      await deleteGoldLot(editing.id)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Edit Gold Lot' : 'Log Gold Purchase'}>
      <div className="px-5 pb-6 space-y-4">
        <div>
          <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
            Grams Owned
          </label>
          <div
            className="flex items-center gap-2 px-4 py-3.5 rounded-2xl border"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <input
              autoFocus
              type="text"
              inputMode="decimal"
              value={grams}
              onChange={(e) => /^\d*\.?\d{0,3}$/.test(e.target.value) && setGrams(e.target.value)}
              placeholder="0.000"
              className="font-mono-num text-2xl bg-transparent outline-none flex-1"
              style={{ color: 'var(--color-text)' }}
            />
            <span className="font-mono-num text-base" style={{ color: 'var(--color-text-faint)' }}>
              g
            </span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
            Price Paid Per Gram (optional)
          </label>
          <div
            className="flex items-center gap-2 px-4 py-3.5 rounded-2xl border"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <span className="font-mono-num text-base" style={{ color: 'var(--color-text-faint)' }}>
              EGP
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={pricePerGram}
              onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setPricePerGram(e.target.value)}
              placeholder="0.00"
              className="font-mono-num text-2xl bg-transparent outline-none flex-1 text-right"
              style={{ color: 'var(--color-text)' }}
            />
          </div>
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
            placeholder="e.g. Khan El Khalili"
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
            {editing ? 'Save Changes' : 'Add Lot'}
          </button>
        </div>
      </div>
    </Sheet>
  )
}
