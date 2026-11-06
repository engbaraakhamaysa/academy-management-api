import { rateLimit } from 'express-rate-limit';

// Express uses the socket address: trust proxy is deliberately disabled.
export function createLoginRateLimiter(limit = 30, windowMs = 15 * 60 * 1000) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many login attempts' },
  });
}
