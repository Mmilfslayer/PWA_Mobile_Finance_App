// GoldAPI.io client. Free-tier keys are rate-limited, so callers should cache
// aggressively (the repository layer stores every successful fetch in
// goldPriceHistory) and avoid calling on every render.

const GOLDAPI_BASE = 'https://www.goldapi.io/api'

/**
 * Fetch the current gold spot price in EGP per gram (24k) using the user's GoldAPI key.
 * Throws a descriptive error on failure — caller decides how to surface it.
 */
export async function fetchGoldPriceEGP(apiKey) {
  if (!apiKey) {
    const err = new Error('No GoldAPI key configured. Add one in Settings.')
    err.code = 'NO_API_KEY'
    throw err
  }

  const res = await fetch(`${GOLDAPI_BASE}/XAU/EGP`, {
    headers: {
      'x-access-token': apiKey,
      'Content-Type': 'application/json',
    },
  })

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      const err = new Error('GoldAPI key was rejected. Check the key in Settings.')
      err.code = 'INVALID_KEY'
      throw err
    }
    if (res.status === 429) {
      const err = new Error('GoldAPI rate limit reached. Try again later — showing the last cached price.')
      err.code = 'RATE_LIMITED'
      throw err
    }
    const err = new Error(`GoldAPI request failed (${res.status}).`)
    err.code = 'REQUEST_FAILED'
    throw err
  }

  const data = await res.json()
  // GoldAPI returns price_gram_24k (and 22k/21k/18k variants) already in the requested currency.
  if (typeof data.price_gram_24k !== 'number') {
    const err = new Error('Unexpected response from GoldAPI.')
    err.code = 'BAD_RESPONSE'
    throw err
  }
  return {
    pricePerGramEGP: data.price_gram_24k,
    pricePerGram22k: data.price_gram_22k,
    pricePerGram21k: data.price_gram_21k,
    pricePerGram18k: data.price_gram_18k,
    timestamp: data.timestamp,
  }
}
