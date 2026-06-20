import { getDB } from './schema'
import { makeId } from '../lib/id'
import { DEFAULT_INCOME_CATEGORIES, DEFAULT_EXPENSE_CATEGORIES, DEFAULT_SETTINGS } from './schema'

/** Run once on first load. Idempotent — checks meta flag before doing anything. */
export async function ensureSeeded() {
  const db = await getDB()
  const existingFlag = await db.get('meta', 'seeded')
  if (existingFlag?.value) return

  const tx = db.transaction(['accounts', 'categories', 'settings', 'meta'], 'readwrite')

  const cashId = makeId('acct')
  const bankId = makeId('acct')
  const now = new Date().toISOString()

  await tx.objectStore('accounts').put({
    id: cashId,
    name: 'Cash',
    type: 'Cash',
    balance: 0,
    archived: 0,
    createdAt: now,
  })
  await tx.objectStore('accounts').put({
    id: bankId,
    name: 'Bank Account',
    type: 'Bank',
    balance: 0,
    archived: 0,
    createdAt: now,
  })

  for (const name of DEFAULT_INCOME_CATEGORIES) {
    await tx.objectStore('categories').put({ id: makeId('cat'), name, type: 'income' })
  }
  for (const name of DEFAULT_EXPENSE_CATEGORIES) {
    await tx.objectStore('categories').put({ id: makeId('cat'), name, type: 'expense' })
  }

  for (const [key, value] of Object.entries({
    ...DEFAULT_SETTINGS,
    defaultTripAccountId: cashId,
    defaultTransactionAccountId: cashId,
  })) {
    await tx.objectStore('settings').put({ key, value })
  }

  await tx.objectStore('meta').put({ key: 'seeded', value: true })
  await tx.objectStore('meta').put({ key: 'cashAccountId', value: cashId })

  await tx.done
}
