import { ApiError } from './errors.js'

// One shared budget per warm process. Never trust a caller-supplied IP header.
// Keep the slot until analysis settles, even if the browser disconnects.
export function limited(handler, { limit = 10, concurrency = 3, now = Date.now } = {}) {
  const starts = []
  let running = 0
  return async (req, res) => {
    const time = now()
    while (starts.length && starts[0] <= time - 60000) starts.shift()
    if (starts.length >= limit || running >= concurrency) {
      const wait = starts.length >= limit ? Math.ceil((starts[0] + 60000 - time) / 1000) : 5
      res.set('Retry-After', String(wait))
      throw new ApiError(429, 'REVIEW_BUSY', 'Review capacity reached. Please retry shortly.')
    }
    starts.push(time)
    running++
    try {
      await handler(req, res)
    } finally {
      running--
    }
  }
}
