function positiveInteger(value, fallback) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function httpSecurityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  })
  next()
}

export function createMemoryRateLimiter({
  scope,
  windowMs = 60_000,
  max = 120,
  key = req => req.ip,
  skip = req => req.method === 'OPTIONS',
} = {}) {
  const safeWindowMs = positiveInteger(windowMs, 60_000)
  const safeMax = positiveInteger(max, 120)
  const entries = new Map()

  return function memoryRateLimiter(req, res, next) {
    if (skip(req)) return next()
    const now = Date.now()
    const identity = String(key(req) || 'unknown')
    const entryKey = `${scope || 'api'}:${identity}`
    let entry = entries.get(entryKey)
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + safeWindowMs }
      entries.set(entryKey, entry)
    }

    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
    res.set({
      'RateLimit-Limit': String(safeMax),
      'RateLimit-Remaining': String(Math.max(0, safeMax - entry.count - 1)),
      'RateLimit-Reset': String(resetSeconds),
    })
    if (entry.count >= safeMax) {
      res.set('Retry-After', String(resetSeconds))
      return res.status(429).json({
        success: false,
        message: '请求过于频繁，请稍后重试',
        retryAfterSeconds: resetSeconds,
      })
    }
    entry.count += 1

    if (entries.size > 10_000) {
      for (const [storedKey, storedEntry] of entries) {
        if (storedEntry.resetAt <= now || entries.size > 10_000) entries.delete(storedKey)
        if (entries.size <= 10_000) break
      }
    }
    return next()
  }
}
