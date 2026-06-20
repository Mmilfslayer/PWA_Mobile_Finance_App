import { useState } from 'react'
import { Plus, Check, Trash2 } from 'lucide-react'
import Sheet from '../layout/Sheet'

export default function CategoryPickerSheet({
  open,
  onClose,
  categories,
  selected,
  onSelect,
  onCreate,
  onDelete,
  title = 'Choose Category',
}) {
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [manageMode, setManageMode] = useState(false)

  function handleSelect(name) {
    onSelect(name)
    onClose()
  }

  async function handleCreate() {
    const trimmed = newName.trim()
    if (!trimmed) return
    await onCreate(trimmed)
    setNewName('')
    setAdding(false)
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="px-3 pb-4">
        <div className="px-2 flex justify-end mb-1">
          <button
            onClick={() => setManageMode((m) => !m)}
            className="text-xs font-medium px-2.5 py-1 rounded-full"
            style={{ color: 'var(--color-text-muted)', background: 'var(--color-surface-raised)' }}
          >
            {manageMode ? 'Done' : 'Manage'}
          </button>
        </div>
        {categories.map((cat) => {
          const isSelected = cat.name === selected
          return (
            <div key={cat.id} className="flex items-center gap-1">
              <button
                onClick={() => (manageMode ? null : handleSelect(cat.name))}
                className="flex-1 flex items-center justify-between px-3.5 py-3.5 rounded-2xl text-left active:scale-[0.98] transition-transform"
                style={{ background: isSelected ? 'var(--color-surface-raised)' : 'transparent' }}
              >
                <span className="text-[15px] font-medium" style={{ color: 'var(--color-text)' }}>
                  {cat.name}
                </span>
                {isSelected && !manageMode && <Check size={18} color="var(--color-brass-bright)" />}
              </button>
              {manageMode && (
                <button
                  onClick={() => onDelete(cat.id)}
                  className="p-2.5 rounded-xl shrink-0"
                  style={{ color: 'var(--color-negative)' }}
                  aria-label={`Delete ${cat.name}`}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          )
        })}

        {adding ? (
          <div className="flex items-center gap-2 px-2 pt-2">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
              placeholder="Category name"
              className="flex-1 px-3.5 py-3 rounded-2xl border text-[15px] outline-none"
              style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-brass)', color: 'var(--color-text)' }}
            />
            <button
              onClick={handleCreate}
              className="px-4 py-3 rounded-2xl text-sm font-medium"
              style={{ background: 'var(--color-brass)', color: 'var(--color-bg)' }}
            >
              Add
            </button>
          </div>
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="w-full flex items-center gap-2 px-3.5 py-3.5 rounded-2xl mt-1"
            style={{ color: 'var(--color-brass-bright)' }}
          >
            <Plus size={18} />
            <span className="text-[15px] font-medium">Add category</span>
          </button>
        )}
      </div>
    </Sheet>
  )
}
