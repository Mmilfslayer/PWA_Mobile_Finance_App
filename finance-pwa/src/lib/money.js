// All monetary amounts are stored internally as integer PIASTERS (1 EGP = 100 piasters).
// This avoids floating point rounding bugs entirely. Never store raw float EGP amounts.

/** Convert a user-facing EGP number/string (may have decimals) into integer piasters. */
export function toPiasters(egpValue) {
  const n = typeof egpValue === 'string' ? parseFloat(egpValue) : egpValue
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 100)
}

/** Convert integer piasters back into an EGP float for display/math. */
export function toEGP(piasters) {
  return (piasters || 0) / 100
}

/** Format integer piasters as an EGP currency string, e.g. "1,234.50 EGP". */
export function formatEGP(piasters, { sign = false, compact = false } = {}) {
  const egp = toEGP(piasters)
  const abs = Math.abs(egp)
  let formatted
  if (compact && abs >= 1000) {
    formatted = new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(egp)
  } else {
    formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(egp)
  }
  if (sign && egp > 0) formatted = '+' + formatted
  return formatted
}

/** Sum an array of integer piaster amounts safely. */
export function sumPiasters(arr) {
  return arr.reduce((acc, v) => acc + (v || 0), 0)
}

/** Round-trip safe multiplier application: amount (piasters) * multiplier (float) -> piasters. */
export function applyMultiplier(piasters, multiplier) {
  return Math.round((piasters || 0) * (multiplier ?? 1))
}
