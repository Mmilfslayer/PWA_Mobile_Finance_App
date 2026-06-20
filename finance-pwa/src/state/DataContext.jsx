import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { getDB, TRIP_CATEGORIES, TRIP_STATUSES } from '../db/schema'
import { ensureSeeded } from '../db/seed'
import * as repo from '../db/repository'
import { recalculateAllBalances } from '../db/recalc'
import { exportAllData, importData } from '../db/importExport'

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const [ready, setReady] = useState(false)
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [transfers, setTransfers] = useState([])
  const [trips, setTrips] = useState([])
  const [tripEntries, setTripEntries] = useState([])
  const [categories, setCategories] = useState([])
  const [goldLots, setGoldLots] = useState([])
  const [goldPriceHistory, setGoldPriceHistory] = useState([])
  const [settings, setSettings] = useState({})
  const [refreshTick, setRefreshTick] = useState(0)

  const refresh = useCallback(() => setRefreshTick((t) => t + 1), [])

  useEffect(() => {
    let cancelled = false
    async function init() {
      await ensureSeeded()
      const db = await getDB()
      const [acc, txn, trf, trp, tent, cats, gold, goldHist, settingsRows] = await Promise.all([
        db.getAll('accounts'),
        db.getAll('transactions'),
        db.getAll('transfers'),
        db.getAll('trips'),
        db.getAll('tripEntries'),
        db.getAll('categories'),
        db.getAll('goldLots'),
        db.getAll('goldPriceHistory'),
        db.getAll('settings'),
      ])
      if (cancelled) return
      setAccounts(acc)
      setTransactions(txn)
      setTransfers(trf)
      setTrips(trp)
      setTripEntries(tent)
      setCategories(cats)
      setGoldLots(gold)
      setGoldPriceHistory(goldHist)
      const settingsObj = {}
      for (const r of settingsRows) settingsObj[r.key] = r.value
      setSettings(settingsObj)
      setReady(true)
    }
    init()
    return () => {
      cancelled = true
    }
  }, [refreshTick])

  // Wrap every repository mutation so the UI refreshes automatically afterward.
  const actions = useWrappedActions(refresh)

  const value = {
    ready,
    accounts: accounts.filter((a) => !a.archived),
    archivedAccounts: accounts.filter((a) => a.archived),
    allAccounts: accounts,
    transactions,
    transfers,
    trips,
    tripEntries,
    categories,
    incomeCategories: categories.filter((c) => c.type === 'income'),
    expenseCategories: categories.filter((c) => c.type === 'expense'),
    goldLots,
    goldPriceHistory,
    settings,
    refresh,
    tripCategories: TRIP_CATEGORIES,
    tripStatuses: TRIP_STATUSES,
    ...actions,
  }

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

function useWrappedActions(refresh) {
  const wrap = useCallback(
    (fn) =>
      async (...args) => {
        const result = await fn(...args)
        refresh()
        return result
      },
    [refresh]
  )

  return {
    createAccount: wrap(repo.createAccount),
    updateAccount: wrap(repo.updateAccount),
    deleteAccountSafely: wrap(repo.deleteAccountSafely),
    archiveAccount: wrap(repo.archiveAccount),

    createTransaction: wrap(repo.createTransaction),
    updateTransaction: wrap(repo.updateTransaction),
    deleteTransaction: wrap(repo.deleteTransaction),

    createTransfer: wrap(repo.createTransfer),
    deleteTransfer: wrap(repo.deleteTransfer),

    createCategory: wrap(repo.createCategory),
    updateCategory: wrap(repo.updateCategory),
    deleteCategory: wrap(repo.deleteCategory),

    createTrip: wrap(repo.createTrip),
    updateTripMeta: wrap(repo.updateTripMeta),
    addTripEntry: wrap(repo.addTripEntry),
    updateTripEntry: wrap(repo.updateTripEntry),
    deleteTripEntry: wrap(repo.deleteTripEntry),
    setTripReimbursement: wrap(repo.setTripReimbursement),
    setTripStatus: wrap(repo.setTripStatus),
    deleteTrip: wrap(repo.deleteTrip),

    addGoldLot: wrap(repo.addGoldLot),
    updateGoldLot: wrap(repo.updateGoldLot),
    deleteGoldLot: wrap(repo.deleteGoldLot),
    cacheGoldPrice: wrap(repo.cacheGoldPrice),

    setSetting: wrap(repo.setSetting),
    recalculateAllBalances: wrap(recalculateAllBalances),
    exportAllData,
    importData: wrap(importData),
  }
}

// eslint-disable-next-line react-refresh/only-export-components -- standard React Context pattern: exporting the `useData` hook alongside its `DataProvider` is intentional and doesn't affect production behavior, only dev Fast Refresh granularity
export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within DataProvider')
  return ctx
}
