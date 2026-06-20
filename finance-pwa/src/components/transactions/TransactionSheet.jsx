import { useEffect, useState } from 'react'
import Sheet from '../layout/Sheet'
import AccountField from '../accounts/AccountField'
import AccountPickerSheet from '../accounts/AccountPickerSheet'
import CategoryPickerSheet from './CategoryPickerSheet'
import AmountInput from './AmountInput'
import { useData } from '../../state/DataContext'
import { toPiasters, toEGP } from '../../lib/money'
import { todayCairoISO } from '../../lib/date'

export default function TransactionSheet({ open, onClose, type, editing = null }) {
  const {
    accounts,
    incomeCategories,
    expenseCategories,
    settings,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    createCategory,
    deleteCategory,
  } = useData()

  const categories = type === 'income' ? incomeCategories : expenseCategories
  const defaultAccountId = settings.defaultTransactionAccountId || accounts[0]?.id

  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('')
  const [accountId, setAccountId] = useState(defaultAccountId)
  const [date, setDate] = useState(todayCairoISO())
  const [note, setNote] = useState('')
  const [accountSheetOpen, setAccountSheetOpen] = useState(false)
  const [categorySheetOpen, setCategorySheetOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  // Sync local form state from props whenever the sheet opens (fresh or editing
  // a different record). Guarded by `open` so this never runs while closed;
  // intentionally synchronous since it's syncing to an external prop change,
  // not derived render state.
  useEffect(() => {
    if (!open) return
    /* eslint-disable react-hooks/set-state-in-effect -- syncing form state to the `editing` prop on open */
    if (editing) {
      setAmount(String(toEGP(editing.rawAmount ?? editing.amount)))
      setCategory(editing.category)
      setAccountId(editing.accountId)
      setDate(editing.date)
      setNote(editing.note || '')
    } else {
      setAmount('')
      setCategory(categories[0]?.name || '')
      setAccountId(defaultAccountId)
      setDate(todayCairoISO())
      setNote('')
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally only resync on open/editing change, not every category/account list update
  }, [open, editing])

  const selectedAccount = accounts.find((a) => a.id === accountId)
  const isFreelance = type === 'income' && category === 'Freelance'
  const multiplier = settings.freelanceMultiplier ?? 1
  const previewAmount = amount ? toPiasters(parseFloat(amount) || 0) : 0
  const previewFinal = isFreelance ? Math.round(previewAmount * multiplier) : previewAmount

  async function handleSave() {
    const piasters = toPiasters(parseFloat(amount) || 0)
    if (piasters <= 0 || !category || !accountId) return
    setSaving(true)
    try {
      if (editing) {
        await updateTransaction(editing.id, { amount: piasters, category, accountId, date, note, type })
      } else {
        await createTransaction({ type, amount: piasters, category, accountId, date, note })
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
      await deleteTransaction(editing.id)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const canSave = parseFloat(amount) > 0 && category && accountId

  return (
    <>
      <Sheet open={open} onClose={onClose} title={editing ? `Edit ${type === 'income' ? 'Income' : 'Expense'}` : type === 'income' ? 'New Income' : 'New Expense'}>
        <div className="px-5 pb-6 space-y-4">
          <AmountInput label="Amount" value={amount} onChange={setAmount} autoFocus={!editing} />

          {isFreelance && amount && multiplier !== 1 && (
            <p className="text-xs px-1" style={{ color: 'var(--color-brass)' }}>
              Freelance multiplier ×{multiplier} applied → credited as {(previewFinal / 100).toFixed(2)} EGP
            </p>
          )}

          <div>
            <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
              Category
            </label>
            <button
              type="button"
              onClick={() => setCategorySheetOpen(true)}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border active:scale-[0.99] transition-transform"
              style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <span className="text-[15px] font-medium" style={{ color: category ? 'var(--color-text)' : 'var(--color-text-faint)' }}>
                {category || 'Select category'}
              </span>
            </button>
          </div>

          <AccountField label="Account" account={selectedAccount} onTap={() => setAccountSheetOpen(true)} />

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
              {editing ? 'Save Changes' : `Add ${type === 'income' ? 'Income' : 'Expense'}`}
            </button>
          </div>
        </div>
      </Sheet>

      <AccountPickerSheet
        open={accountSheetOpen}
        onClose={() => setAccountSheetOpen(false)}
        accounts={accounts}
        selectedId={accountId}
        onSelect={setAccountId}
      />
      <CategoryPickerSheet
        open={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        categories={categories}
        selected={category}
        onSelect={setCategory}
        onCreate={(name) => createCategory(name, type)}
        onDelete={deleteCategory}
        title={type === 'income' ? 'Income Category' : 'Expense Category'}
      />
    </>
  )
}
