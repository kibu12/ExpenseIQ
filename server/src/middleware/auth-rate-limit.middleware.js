import { createHash } from 'node:crypto'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'

const windowMs = 15 * 60 * 1000
const rateLimitResponse = {
  success: false,
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Try again later.',
  },
}

export function createAuthRateLimiters({
  ipLimit = 30,
  accountLimit = 5,
  windowMs: configuredWindowMs = windowMs,
  skipSuccessfulRequests = false,
} = {}) {
  const ipLimiter = rateLimit({
    windowMs: configuredWindowMs,
    limit: ipLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests,
    message: rateLimitResponse,
  })
  const accountLimiter = rateLimit({
    windowMs: configuredWindowMs,
    limit: accountLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests,
    keyGenerator: (req) => {
      const email = typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : ''
      const accountKey = createHash('sha256').update(email).digest('hex')
      return `${ipKeyGenerator(req.ip)}:${accountKey}`
    },
    message: rateLimitResponse,
  })

  return [ipLimiter, accountLimiter]
}
