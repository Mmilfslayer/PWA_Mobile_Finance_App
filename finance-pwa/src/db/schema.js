import { openDB } from 'idb'

// Bump this whenever object stores/indexes change shape.
// Also written into JSON exports as `schemaVersion` so imports can be migrated correctly.
export const DB_NAME = 'ledger-finance-db'
export const DB_VERSION = 1
export const CURRENT_EXPORT_SCHEMA_VERSION = 1

let dbPromise = null

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('accounts')) {
          const store = db.createObjectStore('accounts', { keyPath: 'id' })
          store.createIndex('byArchived', 'archived')
        }
        if (!db.objectStoreNames.contains('transactions')) {
          const store = db.createObjectStore('transactions', { keyPath: 'id' })
          store.createIndex('byAccount', 'accountId')
          store.createIndex('byDate', 'date')
          store.createIndex('byType', 'type')
          store.createIndex('byCategory', 'category')
        }
        if (!db.objectStoreNames.contains('transfers')) {
          const store = db.createObjectStore('transfers', { keyPath: 'id' })
          store.createIndex('byFromAccount', 'fromAccountId')
          store.createIndex('byToAccount', 'toAccountId')
          store.createIndex('byDate', 'date')
        }
        if (!db.objectStoreNames.contains('trips')) {
          const store = db.createObjectStore('trips', { keyPath: 'id' })
          store.createIndex('byStatus', 'status')
          store.createIndex('byStartDate', 'startDate')
        }
        if (!db.objectStoreNames.contains('tripEntries')) {
          const store = db.createObjectStore('tripEntries', { keyPath: 'id' })
          store.createIndex('byTrip', 'tripId')
          store.createIndex('byCategory', 'category')
        }
        if (!db.objectStoreNames.contains('categories')) {
          const store = db.createObjectStore('categories', { keyPath: 'id' })
          store.createIndex('byType', 'type') // 'income' | 'expense'
        }
        if (!db.objectStoreNames.contains('goldLots')) {
          const store = db.createObjectStore('goldLots', { keyPath: 'id' })
          store.createIndex('byDate', 'date')
        }
        if (!db.objectStoreNames.contains('goldPriceHistory')) {
          const store = db.createObjectStore('goldPriceHistory', { keyPath: 'id' })
          store.createIndex('byDate', 'date')
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' })
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' })
        }
      },
    })
  }
  return dbPromise
}

// ---- Fixed, non-editable trip categories (per spec: "Categories are NOT editable") ----
export const TRIP_CATEGORIES = [
  'In-town Transportation',
  'Accommodation',
  'Traveling Tickets',
  'Travel Allowance',
]

export const TRIP_STATUSES = ['Waiting', 'In Process', 'Refunded']

export const DEFAULT_INCOME_CATEGORIES = ['Salary', 'Freelance']

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Food',
  'Personal Transportation',
  'Donation',
  'Entertainment',
  'Mobile Recharge',
  'Work Non Refundable',
]

export const DEFAULT_SETTINGS = {
  freelanceMultiplier: 1,
  allowancePerDay: 5000, // piasters = 50.00 EGP
  goldApiKey: '',
  defaultTripAccountId: null, // filled in after default accounts are created
}
