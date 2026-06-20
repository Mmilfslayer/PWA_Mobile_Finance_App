import { useRef, useState } from 'react'
import { ChevronRight, Download, Upload, RotateCcw } from 'lucide-react'
import PageHeader from '../components/layout/PageHeader'
import AccountField from '../components/accounts/AccountField'
import AccountPickerSheet from '../components/accounts/AccountPickerSheet'
import { useData } from '../state/DataContext'
import { toPiasters, toEGP } from '../lib/money'

export default function Settings() {
  const { accounts, settings, setSetting, exportAllData, importData, recalculateAllBalances } = useData()
  const [tripAccountPickerOpen, setTripAccountPickerOpen] = useState(false)
  const [txnAccountPickerOpen, setTxnAccountPickerOpen] = useState(false)
  const fileInputRef = useRef(null)
  const [importStatus, setImportStatus] = useState('')
  const [recalcStatus, setRecalcStatus] = useState('')

  const tripAccount = accounts.find((a) => a.id === settings.defaultTripAccountId)
  const txnAccount = accounts.find((a) => a.id === settings.defaultTransactionAccountId)

  async function handleExport() {
    const data = await exportAllData()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ledger-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setImportStatus('Importing…')
    try {
      const text = await file.text()
      const result = await importData(text)
      setImportStatus(`Imported successfully (${result.accountsImported} accounts).`)
    } catch (err) {
      setImportStatus(err.message)
    } finally {
      e.target.value = ''
    }
  }

  async function handleRecalculate() {
    setRecalcStatus('Recalculating…')
    const count = await recalculateAllBalances()
    setRecalcStatus(`Done. Verified ${count} account${count !== 1 ? 's' : ''}.`)
  }

  return (
    <div className="max-w-md mx-auto w-full pb-10">
      <PageHeader title="Settings" />

      <div className="px-5 pt-4 space-y-6">
        {/* Freelance multiplier */}
        <Section title="Freelance Multiplier">
          <p className="text-xs mb-2" style={{ color: 'var(--color-text-faint)' }}>
            Applied only to income logged under the "Freelance" category.
          </p>
          <NumberField
            value={settings.freelanceMultiplier ?? 1}
            onChange={(v) => setSetting('freelanceMultiplier', v)}
            suffix="×"
          />
        </Section>

        {/* Allowance per day */}
        <Section title="Travel Allowance Per Day">
          <p className="text-xs mb-2" style={{ color: 'var(--color-text-faint)' }}>
            Suggested amount per day when adding Travel Allowance entries to a trip.
          </p>
          <EGPField value={toEGP(settings.allowancePerDay ?? 5000)} onChange={(v) => setSetting('allowancePerDay', toPiasters(v))} />
        </Section>

        {/* Default trip account */}
        <Section title="Default Trip Account">
          <p className="text-xs mb-2" style={{ color: 'var(--color-text-faint)' }}>
            New trips will be funded from this account by default.
          </p>
          <AccountField account={tripAccount} onTap={() => setTripAccountPickerOpen(true)} />
        </Section>

        {/* Default transaction account */}
        <Section title="Default Account">
          <p className="text-xs mb-2" style={{ color: 'var(--color-text-faint)' }}>
            Pre-selected account for new expenses, income, and transfers.
          </p>
          <AccountField account={txnAccount} onTap={() => setTxnAccountPickerOpen(true)} />
        </Section>

        {/* GoldAPI key */}
        <Section title="GoldAPI Key">
          <p className="text-xs mb-2" style={{ color: 'var(--color-text-faint)' }}>
            From goldapi.io — used to fetch live gold prices.
          </p>
          <input
            type="text"
            value={settings.goldApiKey || ''}
            onChange={(e) => setSetting('goldApiKey', e.target.value)}
            placeholder="goldapi-xxxxxxxx"
            className="w-full px-4 py-3.5 rounded-2xl border text-[15px] outline-none font-mono-num"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
          />
        </Section>

        {/* Data integrity */}
        <Section title="Data Integrity">
          <button
            onClick={handleRecalculate}
            className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border"
            style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
          >
            <span className="flex items-center gap-2 text-[15px] font-medium" style={{ color: 'var(--color-text)' }}>
              <RotateCcw size={16} color="var(--color-brass)" />
              Recalculate Balances
            </span>
            <ChevronRight size={16} color="var(--color-text-faint)" />
          </button>
          {recalcStatus && (
            <p className="text-xs mt-2 px-1" style={{ color: 'var(--color-text-faint)' }}>
              {recalcStatus}
            </p>
          )}
        </Section>

        {/* Import / Export */}
        <Section title="Backup">
          <div className="space-y-2.5">
            <button
              onClick={handleExport}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border"
              style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <span className="flex items-center gap-2 text-[15px] font-medium" style={{ color: 'var(--color-text)' }}>
                <Download size={16} color="var(--color-brass)" />
                Export Data (JSON)
              </span>
              <ChevronRight size={16} color="var(--color-text-faint)" />
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border"
              style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
            >
              <span className="flex items-center gap-2 text-[15px] font-medium" style={{ color: 'var(--color-text)' }}>
                <Upload size={16} color="var(--color-brass)" />
                Import Data (JSON)
              </span>
              <ChevronRight size={16} color="var(--color-text-faint)" />
            </button>
            <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
          </div>
          {importStatus && (
            <p className="text-xs mt-2 px-1" style={{ color: 'var(--color-text-faint)' }}>
              {importStatus}
            </p>
          )}
          <p className="text-xs mt-2 px-1" style={{ color: 'var(--color-text-faint)' }}>
            Importing replaces all current data with the backup file.
          </p>
        </Section>
      </div>

      <AccountPickerSheet
        open={tripAccountPickerOpen}
        onClose={() => setTripAccountPickerOpen(false)}
        accounts={accounts}
        selectedId={settings.defaultTripAccountId}
        onSelect={(id) => setSetting('defaultTripAccountId', id)}
      />
      <AccountPickerSheet
        open={txnAccountPickerOpen}
        onClose={() => setTxnAccountPickerOpen(false)}
        accounts={accounts}
        selectedId={settings.defaultTransactionAccountId}
        onSelect={(id) => setSetting('defaultTransactionAccountId', id)}
      />
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <h2 className="text-xs font-semibold tracking-wide mb-2" style={{ color: 'var(--color-text-muted)' }}>
        {title.toUpperCase()}
      </h2>
      {children}
    </div>
  )
}

function NumberField({ value, onChange, suffix }) {
  const [local, setLocal] = useState(String(value))
  return (
    <div
      className="flex items-center gap-2 px-4 py-3.5 rounded-2xl border"
      style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
    >
      <input
        type="text"
        inputMode="decimal"
        value={local}
        onChange={(e) => {
          setLocal(e.target.value)
          const n = parseFloat(e.target.value)
          if (Number.isFinite(n) && n >= 0) onChange(n)
        }}
        className="font-mono-num text-lg bg-transparent outline-none flex-1"
        style={{ color: 'var(--color-text)' }}
      />
      <span className="font-mono-num text-sm" style={{ color: 'var(--color-text-faint)' }}>
        {suffix}
      </span>
    </div>
  )
}

function EGPField({ value, onChange }) {
  const [local, setLocal] = useState(String(value))
  return (
    <div
      className="flex items-center gap-2 px-4 py-3.5 rounded-2xl border"
      style={{ background: 'var(--color-surface-raised)', borderColor: 'var(--color-border)' }}
    >
      <span className="font-mono-num text-sm" style={{ color: 'var(--color-text-faint)' }}>
        EGP
      </span>
      <input
        type="text"
        inputMode="decimal"
        value={local}
        onChange={(e) => {
          setLocal(e.target.value)
          const n = parseFloat(e.target.value)
          if (Number.isFinite(n) && n >= 0) onChange(n)
        }}
        className="font-mono-num text-lg bg-transparent outline-none flex-1 text-right"
        style={{ color: 'var(--color-text)' }}
      />
    </div>
  )
}
