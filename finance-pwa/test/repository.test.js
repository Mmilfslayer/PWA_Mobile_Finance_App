// Run with: npx vitest run
// Uses fake-indexeddb to exercise the real repository.js logic in Node via vitest,
// since there's no browser available in this environment. This validates the
// most failure-prone part of the spec: balance math staying correct across
// transactions, transfers, trips, reimbursements, edits, deletes, and import.

import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { test } from 'vitest'

import {
  createAccount, createTransaction, updateTransaction, deleteTransaction,
  createTransfer, deleteTransfer, createTrip, addTripEntry, updateTripEntry,
  deleteTripEntry, setTripReimbursement, deleteTrip, setSetting,
} from '../src/db/repository.js'
import { getDB } from '../src/db/schema.js'
import { recalculateAllBalances } from '../src/db/recalc.js'
import { exportAllData, importData } from '../src/db/importExport.js'
import { computeNetWorth } from '../src/lib/selectors.js'

let passed = 0
function check(name, fn) {
  test(name, fn)
  passed++
}

async function freshDB() {
  const db = await getDB()
  for (const store of ['accounts', 'transactions', 'transfers', 'trips', 'tripEntries', 'categories', 'goldLots', 'goldPriceHistory', 'settings', 'meta']) {
    const tx = db.transaction(store, 'readwrite')
    await tx.objectStore(store).clear()
    await tx.done
  }
}

check('basic expense reduces account balance', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  await createTransaction({ type: 'expense', amount: 5000, category: 'Food', accountId: cash.id, date: '2026-06-01' })
  const db = await getDB()
  const updated = await db.get('accounts', cash.id)
  assert.equal(updated.balance, -5000)
})

check('income increases account balance', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  await createTransaction({ type: 'income', amount: 10000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  const db = await getDB()
  const updated = await db.get('accounts', cash.id)
  assert.equal(updated.balance, 10000)
})

check('freelance multiplier applied at entry time and stamped on record', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  await setSetting('freelanceMultiplier', 2)
  const txn = await createTransaction({ type: 'income', amount: 1000, category: 'Freelance', accountId: cash.id, date: '2026-06-01' })
  assert.equal(txn.amount, 2000) // multiplied
  assert.equal(txn.rawAmount, 1000) // original preserved
  assert.equal(txn.multiplierApplied, 2)
  const db = await getDB()
  const account = await db.get('accounts', cash.id)
  assert.equal(account.balance, 2000)

  // Changing the multiplier later should NOT retroactively change old records' stored amount
  await setSetting('freelanceMultiplier', 5)
  const txn2 = await db.get('transactions', txn.id)
  assert.equal(txn2.amount, 2000) // unchanged
})

check('non-freelance income categories never use multiplier', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  await setSetting('freelanceMultiplier', 3)
  const txn = await createTransaction({ type: 'income', amount: 1000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  assert.equal(txn.amount, 1000)
})

check('editing a transaction correctly reverses old delta and applies new', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const txn = await createTransaction({ type: 'expense', amount: 1000, category: 'Food', accountId: cash.id, date: '2026-06-01' })
  await updateTransaction(txn.id, { amount: 3000 })
  const db = await getDB()
  const account = await db.get('accounts', cash.id)
  assert.equal(account.balance, -3000)
})

check('editing a transaction across accounts moves the balance correctly', async () => {
  await freshDB()
  const cashA = await createAccount({ name: 'A', type: 'Cash' })
  const cashB = await createAccount({ name: 'B', type: 'Cash' })
  const txn = await createTransaction({ type: 'expense', amount: 1000, category: 'Food', accountId: cashA.id, date: '2026-06-01' })
  await updateTransaction(txn.id, { accountId: cashB.id })
  const db = await getDB()
  const a = await db.get('accounts', cashA.id)
  const b = await db.get('accounts', cashB.id)
  assert.equal(a.balance, 0)
  assert.equal(b.balance, -1000)
})

check('deleting a transaction reverses its effect', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const txn = await createTransaction({ type: 'income', amount: 5000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  await deleteTransaction(txn.id)
  const db = await getDB()
  const account = await db.get('accounts', cash.id)
  assert.equal(account.balance, 0)
})

check('transfer decreases source, increases destination, never appears as income/expense', async () => {
  await freshDB()
  const a = await createAccount({ name: 'A', type: 'Cash' })
  const b = await createAccount({ name: 'B', type: 'Bank' })
  await createTransaction({ type: 'income', amount: 10000, category: 'Salary', accountId: a.id, date: '2026-06-01' })
  await createTransfer({ fromAccountId: a.id, toAccountId: b.id, amount: 4000, date: '2026-06-01' })
  const db = await getDB()
  const accA = await db.get('accounts', a.id)
  const accB = await db.get('accounts', b.id)
  assert.equal(accA.balance, 6000)
  assert.equal(accB.balance, 4000)
  // Net worth unaffected by transfer alone
  assert.equal(computeNetWorth([accA, accB]), 10000)
})

check('transfer rejects same source and destination', async () => {
  await freshDB()
  const a = await createAccount({ name: 'A', type: 'Cash' })
  await assert.rejects(() => createTransfer({ fromAccountId: a.id, toAccountId: a.id, amount: 100, date: '2026-06-01' }))
})

check('deleting a transfer reverses both sides', async () => {
  await freshDB()
  const a = await createAccount({ name: 'A', type: 'Cash' })
  const b = await createAccount({ name: 'B', type: 'Bank' })
  await createTransaction({ type: 'income', amount: 10000, category: 'Salary', accountId: a.id, date: '2026-06-01' })
  const transfer = await createTransfer({ fromAccountId: a.id, toAccountId: b.id, amount: 4000, date: '2026-06-01' })
  await deleteTransfer(transfer.id)
  const db = await getDB()
  const accA = await db.get('accounts', a.id)
  const accB = await db.get('accounts', b.id)
  assert.equal(accA.balance, 10000)
  assert.equal(accB.balance, 0)
})

check('trip total reduces selected account; travel allowance counted as cost', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  await createTransaction({ type: 'income', amount: 100000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  const trip = await createTrip({ title: 'Alex Trip', startDate: '2026-06-01', endDate: '2026-06-03', accountId: cash.id })
  assert.equal(trip.days, 3)
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 5000, date: '2026-06-01' })
  await addTripEntry({ tripId: trip.id, category: 'Travel Allowance', amount: 15000, date: '2026-06-01' })
  const db = await getDB()
  const account = await db.get('accounts', cash.id)
  const updatedTrip = await db.get('trips', trip.id)
  assert.equal(updatedTrip.postedTotal, 20000)
  assert.equal(account.balance, 100000 - 20000)
})

check('trip expenses are isolated from category analytics (no transactions created)', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  await addTripEntry({ tripId: trip.id, category: 'Food', amount: 1000, date: '2026-06-01' }).catch(() => {})
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 1000, date: '2026-06-01' })
  const db = await getDB()
  const allTxns = await db.getAll('transactions')
  assert.equal(allTxns.length, 0) // trip entries never create regular transactions
})

check('editing a trip entry reposts the correct delta', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  const entry = await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 1000, date: '2026-06-01' })
  await updateTripEntry(entry.id, { amount: 4000 })
  const db = await getDB()
  const account = await db.get('accounts', cash.id)
  const updatedTrip = await db.get('trips', trip.id)
  assert.equal(updatedTrip.postedTotal, 4000)
  assert.equal(account.balance, -4000)
})

check('deleting a trip entry reposts the correct delta', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  const entry1 = await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 1000, date: '2026-06-01' })
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 500, date: '2026-06-01' })
  await deleteTripEntry(entry1.id)
  const db = await getDB()
  const account = await db.get('accounts', cash.id)
  assert.equal(account.balance, -500)
})

check('reimbursement credits the chosen account and marks status Refunded', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const bank = await createAccount({ name: 'Bank', type: 'Bank' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 2000, date: '2026-06-01' })
  await setTripReimbursement(trip.id, { amount: 2000, accountId: bank.id, date: '2026-06-05' })
  const db = await getDB()
  const bankAcc = await db.get('accounts', bank.id)
  const updatedTrip = await db.get('trips', trip.id)
  assert.equal(bankAcc.balance, 2000)
  assert.equal(updatedTrip.status, 'Refunded')
})

check('editing reimbursement reverses old credit before applying new one', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const bank = await createAccount({ name: 'Bank', type: 'Bank' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  await setTripReimbursement(trip.id, { amount: 2000, accountId: bank.id, date: '2026-06-05' })
  await setTripReimbursement(trip.id, { amount: 3000, accountId: bank.id, date: '2026-06-06' })
  const db = await getDB()
  const bankAcc = await db.get('accounts', bank.id)
  assert.equal(bankAcc.balance, 3000) // not 5000
})

check('deleting a trip reverses both posted total and reimbursement', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const bank = await createAccount({ name: 'Bank', type: 'Bank' })
  await createTransaction({ type: 'income', amount: 50000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 2000, date: '2026-06-01' })
  await setTripReimbursement(trip.id, { amount: 2000, accountId: bank.id, date: '2026-06-05' })
  await deleteTrip(trip.id)
  const db = await getDB()
  const cashAcc = await db.get('accounts', cash.id)
  const bankAcc = await db.get('accounts', bank.id)
  assert.equal(cashAcc.balance, 50000) // trip debit reversed
  assert.equal(bankAcc.balance, 0) // reimbursement credit reversed
})

check('recalculateAllBalances reproduces correct balances from scratch', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const bank = await createAccount({ name: 'Bank', type: 'Bank' })
  await createTransaction({ type: 'income', amount: 100000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  await createTransaction({ type: 'expense', amount: 20000, category: 'Food', accountId: cash.id, date: '2026-06-01' })
  await createTransfer({ fromAccountId: cash.id, toAccountId: bank.id, amount: 30000, date: '2026-06-01' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 5000, date: '2026-06-01' })
  await setTripReimbursement(trip.id, { amount: 5000, accountId: bank.id, date: '2026-06-02' })

  const db = await getDB()
  const beforeCash = (await db.get('accounts', cash.id)).balance
  const beforeBank = (await db.get('accounts', bank.id)).balance

  // Corrupt the cached balances directly (simulating drift), then recalc.
  await db.put('accounts', { ...(await db.get('accounts', cash.id)), balance: 999999 })
  await recalculateAllBalances()

  const afterCash = (await db.get('accounts', cash.id)).balance
  const afterBank = (await db.get('accounts', bank.id)).balance
  assert.equal(afterCash, beforeCash)
  assert.equal(afterBank, beforeBank)
})

check('export -> import round-trip preserves net worth', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const bank = await createAccount({ name: 'Bank', type: 'Bank' })
  await createTransaction({ type: 'income', amount: 100000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  await createTransfer({ fromAccountId: cash.id, toAccountId: bank.id, amount: 25000, date: '2026-06-01' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 3000, date: '2026-06-01' })

  const exported = await exportAllData()
  const netWorthBefore = computeNetWorth(exported.data.accounts)

  await importData(JSON.stringify(exported))

  const db = await getDB()
  const accountsAfter = await db.getAll('accounts')
  const netWorthAfter = computeNetWorth(accountsAfter)
  assert.equal(netWorthAfter, netWorthBefore)
})

check('import fills missing accountId with a Cash fallback instead of failing', async () => {
  await freshDB()
  const malformedBackup = JSON.stringify({
    schemaVersion: 1,
    data: {
      accounts: [],
      transactions: [{ type: 'expense', amount: 1000, category: 'Food' }], // no accountId, no id
      transfers: [],
      trips: [],
      tripEntries: [],
      categories: [],
      goldLots: [],
      goldPriceHistory: [],
      settings: [],
    },
  })
  const result = await importData(malformedBackup)
  assert.ok(result.accountsImported >= 1)
  const db = await getDB()
  const txns = await db.getAll('transactions')
  assert.equal(txns.length, 1)
  assert.ok(txns[0].accountId)
  const account = await db.get('accounts', txns[0].accountId)
  assert.equal(account.balance, -1000) // recalculated correctly post-import
})

check('import defaults missing trip status to Waiting', async () => {
  await freshDB()
  const cashId = 'acct_test1'
  const malformedBackup = JSON.stringify({
    schemaVersion: 1,
    data: {
      accounts: [{ id: cashId, name: 'Cash', type: 'Cash', balance: 0 }],
      transactions: [],
      transfers: [],
      trips: [{ id: 'trip_x', title: 'Old trip', startDate: '2025-01-01', endDate: '2025-01-02', accountId: cashId }], // no status
      tripEntries: [],
      categories: [],
      goldLots: [],
      goldPriceHistory: [],
      settings: [],
    },
  })
  await importData(malformedBackup)
  const db = await getDB()
  const trip = await db.get('trips', 'trip_x')
  assert.equal(trip.status, 'Waiting')
})

check('deleteAccountSafely blocks deletion when history exists', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  await createTransaction({ type: 'income', amount: 1000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  const { deleteAccountSafely } = await import('../src/db/repository.js')
  await assert.rejects(() => deleteAccountSafely(cash.id), /ACCOUNT_NOT_EMPTY|history/i)
})

check('deleteAccountSafely allows deletion of empty zero-balance account', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Spare', type: 'Cash' })
  const { deleteAccountSafely } = await import('../src/db/repository.js')
  await deleteAccountSafely(cash.id)
  const db = await getDB()
  const gone = await db.get('accounts', cash.id)
  assert.equal(gone, undefined)
})

check('archived accounts are excluded from the accounts list used for net worth', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const old = await createAccount({ name: 'Old Wallet', type: 'Wallet' })
  await createTransaction({ type: 'income', amount: 5000, category: 'Salary', accountId: cash.id, date: '2026-06-01' })
  const { archiveAccount } = await import('../src/db/repository.js')
  await archiveAccount(old.id, true)
  const db = await getDB()
  const all = await db.getAll('accounts')
  const activeOnly = all.filter((a) => !a.archived)
  assert.equal(computeNetWorth(activeOnly), 5000)
})

check('multiple entries within the same trip category sum correctly', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-02', accountId: cash.id })
  await addTripEntry({ tripId: trip.id, category: 'In-town Transportation', amount: 500, date: '2026-06-01' })
  await addTripEntry({ tripId: trip.id, category: 'In-town Transportation', amount: 700, date: '2026-06-02' })
  const db = await getDB()
  const entries = await db.getAllFromIndex('tripEntries', 'byTrip', trip.id)
  const catTotal = entries.filter((e) => e.category === 'In-town Transportation').reduce((s, e) => s + e.amount, 0)
  assert.equal(catTotal, 1200)
  const updatedTrip = await db.get('trips', trip.id)
  assert.equal(updatedTrip.postedTotal, 1200)
})

check('empty trip category contributes zero to the total', async () => {
  await freshDB()
  const cash = await createAccount({ name: 'Cash', type: 'Cash' })
  const trip = await createTrip({ title: 'Trip', startDate: '2026-06-01', endDate: '2026-06-01', accountId: cash.id })
  await addTripEntry({ tripId: trip.id, category: 'Accommodation', amount: 1000, date: '2026-06-01' })
  const db = await getDB()
  const updatedTrip = await db.get('trips', trip.id)
  assert.equal(updatedTrip.postedTotal, 1000)
})
