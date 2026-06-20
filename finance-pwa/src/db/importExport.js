import { getDB, CURRENT_EXPORT_SCHEMA_VERSION, TRIP_CATEGORIES, DEFAULT_SETTINGS } from './schema'
import { makeId } from '../lib/id'
import { recalculateAllBalances } from './recalc'
import { todayCairoISO } from '../lib/date'

const STORES = [
  'accounts',
  'transactions',
  'transfers',
  'trips',
  'tripEntries',
  'categories',
  'goldLots',
  'goldPriceHistory',
  'settings',
]

export async function exportAllData() {
  const db = await getDB()
  const data = {}
  for (const storeName of STORES) {
    data[storeName] = await db.getAll(storeName)
  }
  return {
    schemaVersion: CURRENT_EXPORT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  }
}

// ----------------------------------------------------------------------------
// MIGRATION PIPELINE — never reject a valid old backup for missing fields.
// Each migration step takes the raw parsed object and returns a normalized one
// on the CURRENT schema shape. Add new steps here as schemaVersion increments.
// ----------------------------------------------------------------------------

function detectVersion(parsed) {
  if (typeof parsed?.schemaVersion === 'number') return parsed.schemaVersion
  // Very old / hand-edited exports might just be a flat { accounts, transactions, ... } object.
  return 0
}

function normalizeShape(parsed) {
  // Versions 0 and 1 currently share a shape: { data: {...} } or a flat object.
  // Future schema bumps add real transforms here, keyed by version number.
  return parsed.data || parsed
}

function fillMissingFields(data) {
  const cashFallbackId = makeId('acct')
  let usedFallbackCash = false

  const accounts = Array.isArray(data.accounts) ? [...data.accounts] : []
  const accountIds = new Set(accounts.map((a) => a.id))

  function ensureCashFallback() {
    if (!usedFallbackCash) {
      accounts.push({
        id: cashFallbackId,
        name: 'Cash',
        type: 'Cash',
        balance: 0,
        archived: 0,
        createdAt: new Date().toISOString(),
      })
      accountIds.add(cashFallbackId)
      usedFallbackCash = true
    }
    return cashFallbackId
  }

  // Accounts: fill missing optional fields.
  for (const a of accounts) {
    if (a.archived === undefined) a.archived = 0
    if (a.balance === undefined) a.balance = 0
    if (!a.createdAt) a.createdAt = new Date().toISOString()
    if (!a.type) a.type = 'Other'
  }

  // Transactions: missing accountId -> Cash fallback. Missing fields get sane defaults.
  const transactions = Array.isArray(data.transactions) ? [...data.transactions] : []
  for (const t of transactions) {
    if (!t.id) t.id = makeId('txn')
    if (!t.accountId || !accountIds.has(t.accountId)) {
      t.accountId = ensureCashFallback()
    }
    if (!t.type) t.type = 'expense'
    if (typeof t.amount !== 'number') t.amount = 0
    if (t.rawAmount === undefined) t.rawAmount = t.amount
    if (t.multiplierApplied === undefined) t.multiplierApplied = 1
    if (!t.category) t.category = t.type === 'income' ? 'Salary' : 'Food'
    if (!t.date) t.date = todayCairoISO()
    if (!t.note) t.note = ''
    if (!t.createdAt) t.createdAt = new Date().toISOString()
  }

  // Transfers
  const transfers = Array.isArray(data.transfers) ? [...data.transfers] : []
  for (const tr of transfers) {
    if (!tr.id) tr.id = makeId('trf')
    if (!tr.fromAccountId || !accountIds.has(tr.fromAccountId)) {
      tr.fromAccountId = ensureCashFallback()
    }
    if (!tr.toAccountId || !accountIds.has(tr.toAccountId)) {
      tr.toAccountId = ensureCashFallback()
    }
    if (typeof tr.amount !== 'number') tr.amount = 0
    if (!tr.date) tr.date = todayCairoISO()
    if (!tr.note) tr.note = ''
    if (!tr.createdAt) tr.createdAt = new Date().toISOString()
  }

  // Trips: missing refund status -> Waiting (per spec).
  const trips = Array.isArray(data.trips) ? [...data.trips] : []
  for (const t of trips) {
    if (!t.id) t.id = makeId('trip')
    if (!t.status) t.status = 'Waiting'
    if (!t.title) t.title = 'Untitled Trip'
    if (!t.startDate) t.startDate = todayCairoISO()
    if (!t.endDate) t.endDate = t.startDate
    if (typeof t.days !== 'number') t.days = 1
    if (!t.accountId || !accountIds.has(t.accountId)) {
      t.accountId = ensureCashFallback()
    }
    if (typeof t.postedTotal !== 'number') t.postedTotal = 0
    if (typeof t.reimbursedAmount !== 'number') t.reimbursedAmount = 0
    if (t.reimbursedAccountId === undefined) t.reimbursedAccountId = null
    if (t.reimbursedDate === undefined) t.reimbursedDate = null
    if (!t.createdAt) t.createdAt = new Date().toISOString()
  }

  const tripIds = new Set(trips.map((t) => t.id))
  const tripEntries = Array.isArray(data.tripEntries) ? [...data.tripEntries] : []
  const validTripEntries = []
  for (const e of tripEntries) {
    if (!e.tripId || !tripIds.has(e.tripId)) continue // orphaned entry, drop safely
    if (!e.id) e.id = makeId('tent')
    if (!e.category || !TRIP_CATEGORIES.includes(e.category)) e.category = TRIP_CATEGORIES[0]
    if (typeof e.amount !== 'number') e.amount = 0
    if (!e.date) e.date = todayCairoISO()
    if (!e.note) e.note = ''
    if (!e.createdAt) e.createdAt = new Date().toISOString()
    validTripEntries.push(e)
  }

  // Categories
  const categories = Array.isArray(data.categories) ? [...data.categories] : []
  for (const c of categories) {
    if (!c.id) c.id = makeId('cat')
    if (!c.type) c.type = 'expense'
  }

  // Gold
  const goldLots = Array.isArray(data.goldLots) ? [...data.goldLots] : []
  for (const g of goldLots) {
    if (!g.id) g.id = makeId('gold')
    if (typeof g.grams !== 'number') g.grams = 0
    if (typeof g.pricePerGramPaid !== 'number') g.pricePerGramPaid = 0
    if (!g.date) g.date = todayCairoISO()
    if (!g.note) g.note = ''
    if (!g.createdAt) g.createdAt = new Date().toISOString()
  }

  const goldPriceHistory = Array.isArray(data.goldPriceHistory) ? [...data.goldPriceHistory] : []
  for (const p of goldPriceHistory) {
    if (!p.id) p.id = makeId('gprice')
    if (!p.date) p.date = new Date().toISOString()
  }

  // Settings: missing -> apply defaults (merged later against DEFAULT_SETTINGS by caller).
  const settings = Array.isArray(data.settings) ? [...data.settings] : []

  return {
    accounts,
    transactions,
    transfers,
    trips,
    tripEntries: validTripEntries,
    categories,
    goldLots,
    goldPriceHistory,
    settings,
  }
}

function validate(data) {
  const errors = []
  if (!Array.isArray(data.accounts) || data.accounts.length === 0) {
    errors.push('No accounts found after normalization — at least one account is required.')
  }
  return errors
}

/**
 * Import a backup file. Wipes current data and replaces it with the imported
 * (migrated + normalized + validated) data, then recalculates balances from
 * history so the result is correct regardless of what the file's stored
 * balances said.
 */
export async function importData(rawJsonText) {
  let parsed
  try {
    parsed = JSON.parse(rawJsonText)
  } catch {
    throw new Error('That file is not valid JSON.')
  }

  const version = detectVersion(parsed)
  const shaped = normalizeShape(parsed, version)
  const filled = fillMissingFields(shaped)
  const errors = validate(filled)
  if (errors.length > 0) {
    throw new Error('Import failed: ' + errors.join(' '))
  }

  const db = await getDB()
  const tx = db.transaction(STORES, 'readwrite')
  for (const storeName of STORES) {
    await tx.objectStore(storeName).clear()
    const rows = filled[storeName] || []
    for (const row of rows) {
      await tx.objectStore(storeName).put(row)
    }
  }
  await tx.done

  // Ensure default settings exist for any keys missing from the import.
  const existingSettings = await db.getAll('settings')
  const existingKeys = new Set(existingSettings.map((s) => s.key))
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (!existingKeys.has(key)) {
      await db.put('settings', { key, value })
    }
  }

  await recalculateAllBalances()

  return { accountsImported: filled.accounts.length }
}
