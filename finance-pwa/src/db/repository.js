import { getDB } from './schema'
import { makeId } from '../lib/id'
import { applyMultiplier } from '../lib/money'
import { todayCairoISO } from '../lib/date'

// ============================================================================
// ARCHITECTURAL RULE: account.balance is a CACHED, DERIVED value.
// It is only ever mutated here, by delta, inside a single IDB transaction that
// also writes the record causing the change. Every entry point below follows
// the same shape: write the record(s) + adjust account balance(s) atomically.
// If balances ever drift, recalc.js can rebuild them from history as ground truth.
// ============================================================================

async function adjustAccountBalance(tx, accountId, deltaPiasters) {
  const store = tx.objectStore('accounts')
  const account = await store.get(accountId)
  if (!account) throw new Error(`Account ${accountId} not found`)
  account.balance = (account.balance || 0) + deltaPiasters
  await store.put(account)
  return account
}

async function getSetting(db, key, fallback) {
  const row = await db.get('settings', key)
  return row ? row.value : fallback
}

/** Same as getSetting, but reads from an already-open transaction's object store
 * instead of starting a new implicit one — required when called mid-transaction,
 * since opening a second transaction on the same db can let the first auto-close
 * while we're awaiting the settings read. */
async function getSettingInTx(tx, key, fallback) {
  const row = await tx.objectStore('settings').get(key)
  return row ? row.value : fallback
}

// ---------------------------------------------------------------------------
// ACCOUNTS
// ---------------------------------------------------------------------------

export async function createAccount({ name, type }) {
  const db = await getDB()
  const account = {
    id: makeId('acct'),
    name: name.trim(),
    type,
    balance: 0,
    archived: 0,
    createdAt: new Date().toISOString(),
  }
  await db.put('accounts', account)
  return account
}

export async function updateAccount(id, patch) {
  const db = await getDB()
  const account = await db.get('accounts', id)
  if (!account) throw new Error('Account not found')
  Object.assign(account, patch)
  await db.put('accounts', account)
  return account
}

/** Safe delete: blocked if the account has any history or a nonzero balance. Caller should archive instead. */
export async function deleteAccountSafely(id) {
  const db = await getDB()
  const [txns, transfersFrom, transfersTo, account] = await Promise.all([
    db.getAllFromIndex('transactions', 'byAccount', id),
    db.getAllFromIndex('transfers', 'byFromAccount', id),
    db.getAllFromIndex('transfers', 'byToAccount', id),
    db.get('accounts', id),
  ])
  if (!account) throw new Error('Account not found')
  const hasHistory = txns.length > 0 || transfersFrom.length > 0 || transfersTo.length > 0
  if (hasHistory || account.balance !== 0) {
    const err = new Error(
      'This account has transaction history or a non-zero balance. Archive it instead of deleting.'
    )
    err.code = 'ACCOUNT_NOT_EMPTY'
    throw err
  }
  await db.delete('accounts', id)
}

export async function archiveAccount(id, archived = true) {
  return updateAccount(id, { archived: archived ? 1 : 0 })
}

// ---------------------------------------------------------------------------
// TRANSACTIONS (Expense / Income)
// ---------------------------------------------------------------------------

/**
 * Create a transaction. For Freelance-category income, the freelance multiplier
 * is applied ONCE at entry time and the resulting amount is what's stored AND
 * what hits the account balance. The multiplier used is stamped onto the record
 * so history stays correct even if the setting changes later.
 */
export async function createTransaction({ type, amount, category, accountId, date, note }) {
  const db = await getDB()
  const tx = db.transaction(['transactions', 'accounts', 'settings'], 'readwrite')

  let finalAmount = amount
  let multiplierApplied = 1
  if (type === 'income' && category === 'Freelance') {
    multiplierApplied = await getSettingInTx(tx, 'freelanceMultiplier', 1)
    finalAmount = applyMultiplier(amount, multiplierApplied)
  }

  const record = {
    id: makeId('txn'),
    type, // 'expense' | 'income'
    amount: finalAmount,
    rawAmount: amount, // amount as entered, before multiplier — kept for editing/audit
    multiplierApplied,
    category,
    accountId,
    date: date || todayCairoISO(),
    note: note || '',
    createdAt: new Date().toISOString(),
  }

  await tx.objectStore('transactions').put(record)
  const delta = type === 'income' ? finalAmount : -finalAmount
  await adjustAccountBalance(tx, accountId, delta)

  await tx.done
  return record
}

export async function updateTransaction(id, patch) {
  const db = await getDB()
  const tx = db.transaction(['transactions', 'accounts', 'settings'], 'readwrite')
  const store = tx.objectStore('transactions')
  const existing = await store.get(id)
  if (!existing) throw new Error('Transaction not found')

  // Reverse the old effect first.
  const oldDelta = existing.type === 'income' ? existing.amount : -existing.amount
  await adjustAccountBalance(tx, existing.accountId, -oldDelta)

  const merged = { ...existing, ...patch }

  // Recompute freelance multiplier if relevant fields changed.
  let finalAmount
  let multiplierApplied
  if (merged.type === 'income' && merged.category === 'Freelance') {
    multiplierApplied = await getSettingInTx(tx, 'freelanceMultiplier', 1)
    finalAmount = applyMultiplier(patch.amount ?? existing.rawAmount, multiplierApplied)
  } else {
    finalAmount = patch.amount ?? existing.rawAmount ?? existing.amount
    multiplierApplied = 1
  }

  const updated = {
    ...merged,
    amount: finalAmount,
    rawAmount: patch.amount ?? existing.rawAmount ?? existing.amount,
    multiplierApplied,
  }

  await store.put(updated)
  const newDelta = updated.type === 'income' ? updated.amount : -updated.amount
  await adjustAccountBalance(tx, updated.accountId, newDelta)

  await tx.done
  return updated
}

export async function deleteTransaction(id) {
  const db = await getDB()
  const tx = db.transaction(['transactions', 'accounts'], 'readwrite')
  const store = tx.objectStore('transactions')
  const existing = await store.get(id)
  if (!existing) throw new Error('Transaction not found')

  const oldDelta = existing.type === 'income' ? existing.amount : -existing.amount
  await adjustAccountBalance(tx, existing.accountId, -oldDelta)
  await store.delete(id)

  await tx.done
}

// ---------------------------------------------------------------------------
// TRANSFERS
// ---------------------------------------------------------------------------

export async function createTransfer({ fromAccountId, toAccountId, amount, date, note }) {
  if (fromAccountId === toAccountId) {
    throw new Error('Source and destination accounts must differ')
  }
  const db = await getDB()
  const tx = db.transaction(['transfers', 'accounts'], 'readwrite')

  const record = {
    id: makeId('trf'),
    fromAccountId,
    toAccountId,
    amount,
    date: date || todayCairoISO(),
    note: note || '',
    createdAt: new Date().toISOString(),
  }

  await tx.objectStore('transfers').put(record)
  await adjustAccountBalance(tx, fromAccountId, -amount)
  await adjustAccountBalance(tx, toAccountId, amount)

  await tx.done
  return record
}

export async function deleteTransfer(id) {
  const db = await getDB()
  const tx = db.transaction(['transfers', 'accounts'], 'readwrite')
  const store = tx.objectStore('transfers')
  const existing = await store.get(id)
  if (!existing) throw new Error('Transfer not found')

  await adjustAccountBalance(tx, existing.fromAccountId, existing.amount)
  await adjustAccountBalance(tx, existing.toAccountId, -existing.amount)
  await store.delete(id)

  await tx.done
}

// ---------------------------------------------------------------------------
// CATEGORIES
// ---------------------------------------------------------------------------

export async function createCategory(name, type) {
  const db = await getDB()
  const record = { id: makeId('cat'), name: name.trim(), type }
  await db.put('categories', record)
  return record
}

export async function deleteCategory(id) {
  const db = await getDB()
  await db.delete('categories', id)
}

export async function updateCategory(id, name) {
  const db = await getDB()
  const cat = await db.get('categories', id)
  if (!cat) throw new Error('Category not found')
  cat.name = name.trim()
  await db.put('categories', cat)
  return cat
}

// ---------------------------------------------------------------------------
// TRIPS
// Trips post a SINGLE net debit to the selected account, derived from the sum
// of all entry amounts across the trip's four fixed categories (including
// Travel Allowance, which the spec defines as days × allowancePerDay and is
// treated as a normal trip-cost entry like the others). When a trip is marked
// Refunded, an explicit reimbursement amount is credited back into a chosen
// account — trips never silently change the ledger without a stamped record.
// ---------------------------------------------------------------------------

export async function createTrip({ title, startDate, endDate, accountId }) {
  const db = await getDB()
  const days = daysInclusiveLocal(startDate, endDate)
  const tripAccountId = accountId || (await getSetting(db, 'defaultTripAccountId', null))
  const trip = {
    id: makeId('trip'),
    title: title.trim(),
    startDate,
    endDate,
    days,
    status: 'Waiting',
    accountId: tripAccountId,
    postedTotal: 0, // running total currently debited from the account
    reimbursedAmount: 0,
    reimbursedAccountId: null,
    reimbursedDate: null,
    createdAt: new Date().toISOString(),
  }
  await db.put('trips', trip)
  return trip
}

function daysInclusiveLocal(startDateStr, endDateStr) {
  const start = new Date(startDateStr + 'T00:00:00')
  const end = new Date(endDateStr + 'T00:00:00')
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000)
  return Math.max(1, diff + 1)
}

export async function updateTripMeta(id, patch) {
  const db = await getDB()
  const trip = await db.get('trips', id)
  if (!trip) throw new Error('Trip not found')
  const updated = { ...trip, ...patch }
  if (patch.startDate || patch.endDate) {
    updated.days = daysInclusiveLocal(updated.startDate, updated.endDate)
  }
  await db.put('trips', updated)
  // If days changed, any existing Travel Allowance auto-entry total may need recompute by caller.
  return updated
}

/** Recompute a trip's postedTotal from its entries and re-post the delta to the trip's account. */
async function repostTripTotal(tx, tripId) {
  const tripsStore = tx.objectStore('trips')
  const entriesStore = tx.objectStore('tripEntries')
  const trip = await tripsStore.get(tripId)
  if (!trip) throw new Error('Trip not found')

  const entries = await entriesStore.index('byTrip').getAll(tripId)
  const newTotal = entries.reduce((sum, e) => sum + (e.amount || 0), 0)
  const delta = newTotal - (trip.postedTotal || 0)

  if (trip.accountId && delta !== 0) {
    await adjustAccountBalance(tx, trip.accountId, -delta)
  }

  trip.postedTotal = newTotal
  await tripsStore.put(trip)
  return trip
}

export async function addTripEntry({ tripId, category, amount, note, date }) {
  const db = await getDB()
  const tx = db.transaction(['tripEntries', 'trips', 'accounts'], 'readwrite')

  const entry = {
    id: makeId('tent'),
    tripId,
    category,
    amount,
    note: note || '',
    date: date || todayCairoISO(),
    createdAt: new Date().toISOString(),
  }
  await tx.objectStore('tripEntries').put(entry)
  await repostTripTotal(tx, tripId)

  await tx.done
  return entry
}

export async function updateTripEntry(id, patch) {
  const db = await getDB()
  const tx = db.transaction(['tripEntries', 'trips', 'accounts'], 'readwrite')
  const store = tx.objectStore('tripEntries')
  const existing = await store.get(id)
  if (!existing) throw new Error('Trip entry not found')
  const updated = { ...existing, ...patch }
  await store.put(updated)
  await repostTripTotal(tx, existing.tripId)

  await tx.done
  return updated
}

export async function deleteTripEntry(id) {
  const db = await getDB()
  const tx = db.transaction(['tripEntries', 'trips', 'accounts'], 'readwrite')
  const store = tx.objectStore('tripEntries')
  const existing = await store.get(id)
  if (!existing) throw new Error('Trip entry not found')
  const tripId = existing.tripId
  await store.delete(id)
  await repostTripTotal(tx, tripId)

  await tx.done
}

/** Mark a trip Refunded and credit the reimbursement into the chosen account. Idempotent-safe via reversal. */
export async function setTripReimbursement(tripId, { amount, accountId, date }) {
  const db = await getDB()
  const tx = db.transaction(['trips', 'accounts'], 'readwrite')
  const store = tx.objectStore('trips')
  const trip = await store.get(tripId)
  if (!trip) throw new Error('Trip not found')

  // Reverse any previous reimbursement credit before applying the new one (handles edits).
  if (trip.reimbursedAmount && trip.reimbursedAccountId) {
    await adjustAccountBalance(tx, trip.reimbursedAccountId, -trip.reimbursedAmount)
  }

  trip.status = 'Refunded'
  trip.reimbursedAmount = amount
  trip.reimbursedAccountId = accountId
  trip.reimbursedDate = date || todayCairoISO()
  await store.put(trip)

  await adjustAccountBalance(tx, accountId, amount)

  await tx.done
  return trip
}

export async function setTripStatus(tripId, status) {
  const db = await getDB()
  const trip = await db.get('trips', tripId)
  if (!trip) throw new Error('Trip not found')
  trip.status = status
  await db.put('trips', trip)
  return trip
}

export async function deleteTrip(tripId) {
  const db = await getDB()
  const tx = db.transaction(['trips', 'tripEntries', 'accounts'], 'readwrite')
  const tripsStore = tx.objectStore('trips')
  const entriesStore = tx.objectStore('tripEntries')
  const trip = await tripsStore.get(tripId)
  if (!trip) throw new Error('Trip not found')

  // Reverse the posted total.
  if (trip.accountId && trip.postedTotal) {
    await adjustAccountBalance(tx, trip.accountId, trip.postedTotal)
  }
  // Reverse any reimbursement credit.
  if (trip.reimbursedAmount && trip.reimbursedAccountId) {
    await adjustAccountBalance(tx, trip.reimbursedAccountId, -trip.reimbursedAmount)
  }

  const entries = await entriesStore.index('byTrip').getAll(tripId)
  for (const e of entries) await entriesStore.delete(e.id)
  await tripsStore.delete(tripId)

  await tx.done
}

// ---------------------------------------------------------------------------
// GOLD
// ---------------------------------------------------------------------------

export async function addGoldLot({ grams, pricePerGramPaid, date, note }) {
  const db = await getDB()
  const record = {
    id: makeId('gold'),
    grams,
    pricePerGramPaid: pricePerGramPaid || 0,
    date: date || todayCairoISO(),
    note: note || '',
    createdAt: new Date().toISOString(),
  }
  await db.put('goldLots', record)
  return record
}

export async function updateGoldLot(id, patch) {
  const db = await getDB()
  const lot = await db.get('goldLots', id)
  if (!lot) throw new Error('Gold lot not found')
  Object.assign(lot, patch)
  await db.put('goldLots', lot)
  return lot
}

export async function deleteGoldLot(id) {
  const db = await getDB()
  await db.delete('goldLots', id)
}

export async function cacheGoldPrice(pricePerGramEGP) {
  const db = await getDB()
  const record = {
    id: makeId('gprice'),
    pricePerGramEGP,
    date: new Date().toISOString(),
  }
  await db.put('goldPriceHistory', record)
  return record
}

// ---------------------------------------------------------------------------
// SETTINGS
// ---------------------------------------------------------------------------

export async function getAllSettings() {
  const db = await getDB()
  const rows = await db.getAll('settings')
  const obj = {}
  for (const r of rows) obj[r.key] = r.value
  return obj
}

export async function setSetting(key, value) {
  const db = await getDB()
  await db.put('settings', { key, value })
}
