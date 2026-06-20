/** Generate a unique id. Prefer crypto.randomUUID when available (all modern mobile Safari/Chrome support it). */
export function makeId(prefix = '') {
  const uuid =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`
  return prefix ? `${prefix}_${uuid}` : uuid
}
