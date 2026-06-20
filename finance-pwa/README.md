# Ledger — Personal Finance PWA

A mobile-first, offline-first Progressive Web App for daily expense tracking, work-trip
reimbursement tracking, and gold investment tracking. Built for daily use on iPhone.

## Quick start

```bash
npm install
npm run dev       # local dev server with hot reload
npm run build     # production build -> dist/
npm run preview   # serve the production build locally
npm run test      # run the repository/balance-math test suite
npm run lint      # eslint
```

Open the dev server URL on your phone (same Wi-Fi network) or deploy `dist/` to any
static host (Vercel, Netlify, GitHub Pages, etc.) — there's no backend to stand up.
To install as a home-screen app on iPhone: open the deployed URL in Safari → Share →
**Add to Home Screen**.

## Stack

- **React 19 + Vite** — UI and build tooling
- **IndexedDB** (via the `idb` wrapper) — local-first storage, no backend, no cloud
- **Tailwind CSS v4** — styling, with CSS custom properties for the design tokens
- **recharts** — charts (lazy-loaded only on the Gold/Insights pages to keep the initial
  bundle small)
- **react-router-dom** (HashRouter) — routing; hash-based so it works from a static file
  server with no server-side rewrite rules
- **vite-plugin-pwa** — service worker, manifest, offline caching
- **date-fns / date-fns-tz** — all date math is pinned to `Africa/Cairo`, never the
  browser's local timezone, per spec
- **vitest + fake-indexeddb** — the entire balance-mutation logic in
  `src/db/repository.js` is covered by tests that run the real code against a
  spec-compliant in-memory IndexedDB implementation (see `test/repository.test.js`)

## Architecture

**Accounts are the single source of truth.** `account.balance` is a cached, derived
integer (piasters — EGP × 100, to avoid float rounding bugs) that is *only* ever
mutated in `src/db/repository.js`, always inside the same IndexedDB transaction as the
record causing the change (a transaction, a transfer, a trip entry, a reimbursement).
There is no parallel balance system anywhere else in the app.

**Net Worth = sum of all (non-archived) account balances. Nothing else.** See
`computeNetWorth` in `src/lib/selectors.js`.

**Self-healing balances.** `src/db/recalc.js` can rebuild every account balance from
scratch by replaying the full transaction/transfer/trip history. This runs
automatically after every import, and is exposed as a manual **Recalculate Balances**
button in Settings — a safety net if balances ever drift.

**Trips are isolated.** Trip category entries never create regular `transactions`
records, so they never appear in Insights/Analytics. A trip posts a single net debit
(`postedTotal`) to its funding account; marking a trip **Refunded** records an explicit
reimbursement (amount + destination account + date) and credits that account — it does
not silently undo the original debit, so both the spend and the reimbursement remain
visible in history.

## Decisions made beyond the original spec

The original spec had a few ambiguities and contradictions that were resolved with the
project owner before implementation. The resolutions that affect behavior, in case
you're reading the code cold:

1. **Travel Allowance** (`days × allowancePerDay`) is treated as a normal trip-cost
   entry like Accommodation/Tickets/Transportation — it reduces the trip's funding
   account, exactly like every other trip category. If you intended it as a credit
   instead, that's a one-line change in `addTripEntry`/`repostTripTotal`.
2. **Trip "Refunded" status** now carries real financial weight: it requires an amount,
   a destination account, and a date, and credits that account. (Previously the spec
   only described the trip *debit*, with refund as a label with no effect.)
3. **Freelance multiplier** is applied once at entry time, and the multiplier used is
   stamped onto the transaction record (`multiplierApplied`, `rawAmount`). Changing the
   multiplier later in Settings does not retroactively change historical transactions.
4. **Account deletion** is blocked if the account has any transaction/transfer/trip
   history or a non-zero balance — the UI offers **Archive** instead, which hides the
   account from pickers and the Home accounts list but preserves its history and keeps
   it included in Net Worth (archived accounts are simply hidden from active lists).
5. **Gold holdings** are modeled as a log of buy lots (grams + price paid + date), not
   a single editable "total grams" number — this is what makes the value-over-time
   chart and gain/loss figures possible.
6. All monetary values are stored as **integer piasters** (1 EGP = 100 piasters)
   throughout the database and in all arithmetic, converting to/from EGP only at the
   UI boundary (`src/lib/money.js`), to eliminate floating-point rounding bugs.

## Gold prices (GoldAPI.io)

Add your API key from [goldapi.io](https://www.goldapi.io/) in **Settings → GoldAPI
Key**. The app fetches the XAU/EGP price once per Cairo calendar day automatically (or
on-demand via the Refresh button on the Gold page) and caches every successful fetch
locally, so the price history chart and current valuation keep working offline between
fetches. Free-tier GoldAPI keys are rate-limited — the once-per-day auto-fetch and
local caching are both there to respect that.

## Project layout

```
src/
  db/             IndexedDB schema, the repository (balance mutation layer),
                  recalculation engine, and import/export + migration logic
  lib/            money math, Cairo timezone helpers, derived-data selectors,
                  the GoldAPI client
  state/          DataContext — live React state over IndexedDB + wrapped actions
  components/     organized by feature (accounts, transactions, transfers, trips,
                  gold) plus shared layout primitives (Sheet, TabBar, PageHeader)
  pages/          one file per route
test/
  repository.test.js   balance-correctness test suite (runs against real db code)
```

## Known limitations / next steps

- No automated UI/visual tests were run against this build in a real browser (the
  build environment used to generate this project had no headless browser available)
  — all verification is build-level, lint-level, and logic-level (the
  `repository.test.js` suite exercises the real database code end-to-end). Recommend a
  manual pass on an actual iPhone or iOS simulator before relying on this daily.
- Category management (add/edit/delete) currently lives inside the category picker
  bottom sheet's "Manage" mode rather than a standalone Settings screen.
