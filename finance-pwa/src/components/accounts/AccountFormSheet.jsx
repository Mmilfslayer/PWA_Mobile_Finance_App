import { useEffect, useState } from 'react'
import Sheet from '../layout/Sheet'
import { useData } from '../../state/DataContext'

const ACCOUNT_TYPES = ['Cash', 'Bank', 'Savings', 'Wallet', 'Other']

export default function AccountFormSheet({ open, onClose, editing = null }) {
  const { createAccount, updateAccount, archiveAccount, deleteAccountSafely } = useData()
  const [name, setName] = useState('')
  const [type, setType] = useState('Cash')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    /* eslint-disable react-hooks/set-state-in-effect -- syncing form state to the `editing` prop on open */
    setName(editing?.name || '')
    setType(editing?.type || 'Cash')
    setError('')
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, editing])

  async function handleSave() {
    if (!name.trim()) return
    setSaving(true)
    try {
      if (editing) {
        await updateAccount(editing.id, { name: name.trim(), type })
      } else {
        await createAccount({ name: name.trim(), type })
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleArchive() {
    if (!editing) return
    setSaving(true)
    try {
      await archiveAccount(editing.id, true)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!editing) return
    setSaving(true)
    setError('')
    try {
      await deleteAccountSafely(editing.id)
      onClose()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Edit Account' : 'New Account'}>
      <div className="px-5 pb-6 space-y-4">
        <div>
          <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
            Account Name
          </label>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. NBE, CIB, Telda"
            className="w-full px-4 py-3.5 rounded-2xl border text-[15px] outline-none"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
            Type
          </label>
          <div className="flex flex-wrap gap-2">
            {ACCOUNT_TYPES.map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className="px-3.5 py-2 rounded-full text-sm font-medium border"
                style={{
                  background: type === t ? 'var(--color-brass)' : 'transparent',
                  borderColor: type === t ? 'var(--color-brass)' : 'var(--color-border)',
                  color: type === t ? 'var(--color-bg)' : 'var(--color-text-muted)',
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p className="text-xs px-1" style={{ color: 'var(--color-negative)' }}>
            {error}
          </p>
        )}

        <button
          onClick={handleSave}
          disabled={!name.trim() || saving}
          className="w-full py-3.5 rounded-2xl text-sm font-semibold disabled:opacity-40"
          style={{ background: 'var(--color-brass)', color: 'var(--color-bg)' }}
        >
          {editing ? 'Save Changes' : 'Create Account'}
        </button>

        {editing && (
          <div className="flex gap-2">
            <button
              onClick={handleArchive}
              disabled={saving}
              className="flex-1 py-3 rounded-2xl text-sm font-medium"
              style={{ color: 'var(--color-text-muted)', background: 'var(--color-surface-raised)' }}
            >
              Archive
            </button>
            <button
              onClick={handleDelete}
              disabled={saving}
              className="flex-1 py-3 rounded-2xl text-sm font-medium"
              style={{ color: 'var(--color-negative)', background: 'var(--color-surface-raised)' }}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
