export default function AmountInput({ label, value, onChange, autoFocus, placeholder = '0.00' }) {
  function handleChange(e) {
    const raw = e.target.value
    // Allow only digits and a single decimal point, max 2 decimal places.
    if (/^\d*\.?\d{0,2}$/.test(raw) || raw === '') {
      onChange(raw)
    }
  }

  return (
    <div>
      {label && (
        <label className="block text-xs font-medium mb-1.5 tracking-wide" style={{ color: 'var(--color-text-muted)' }}>
          {label}
        </label>
      )}
      <div
        className="flex items-center gap-2 px-4 py-3.5 rounded-2xl border"
        style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
      >
        <span className="font-mono-num text-lg" style={{ color: 'var(--color-text-faint)' }}>
          EGP
        </span>
        <input
          type="text"
          inputMode="decimal"
          autoFocus={autoFocus}
          value={value}
          onChange={handleChange}
          placeholder={placeholder}
          className="font-mono-num text-2xl bg-transparent outline-none flex-1 text-right"
          style={{ color: 'var(--color-text)' }}
        />
      </div>
    </div>
  )
}
