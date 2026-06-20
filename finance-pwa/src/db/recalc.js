import { getDB } from './schema'

/**
 * Recompute every account's balance from scratch by replaying all transactions,
 * transfers, and trip effects. This is the safety net mentioned in the architecture:
 * balances are a cache, and this function is the proof they're correct.
 * Used after import, and exposed as a manual "Recalculate Balances" action in Settings.
 */
export async function recalculateAllBalances() {
  const db = await getDB()
  const tx = db.transaction(
    ['accounts', 'transactions', 'transfers', 'trips'],
    'readwrite'
  )

  const accounts = await tx.objectStore('accounts').getAll()
  const totals = new Map(accounts.map((a) => [a.id, 0]))

  const transactions = await tx.objectStore('transactions').getAll()
  for (const t of transactions) {
    if (!totals.has(t.accountId)) continue // orphaned reference, skip safely
    const delta = t.type === 'income' ? t.amount : -t.amount
    totals.set(t.accountId, totals.get(t.accountId) + delta)
  }

  const transfers = await tx.objectStore('transfers').getAll()
  for (const tr of transfers) {
    if (totals.has(tr.fromAccountId)) {
      totals.set(tr.fromAccountId, totals.get(tr.fromAccountId) - tr.amount)
    }
    if (totals.has(tr.toAccountId)) {
      totals.set(tr.toAccountId, totals.get(tr.toAccountId) + tr.amount)
    }
  }

  const trips = await tx.objectStore('trips').getAll()
  for (const trip of trips) {
    if (trip.accountId && totals.has(trip.accountId) && trip.postedTotal) {
      totals.set(trip.accountId, totals.get(trip.accountId) - trip.postedTotal)
    }
    if (
      trip.reimbursedAccountId &&
      totals.has(trip.reimbursedAccountId) &&
      trip.reimbursedAmount
    ) {
      totals.set(
        trip.reimbursedAccountId,
        totals.get(trip.reimbursedAccountId) + trip.reimbursedAmount
      )
    }
  }

  const accountsStore = tx.objectStore('accounts')
  for (const account of accounts) {
    account.balance = totals.get(account.id) || 0
    await accountsStore.put(account)
  }

  await tx.done
  return accounts.length
}
