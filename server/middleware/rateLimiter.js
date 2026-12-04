import rateLimit from 'express-rate-limit';

/**
 * General API rate limiter to protect backend endpoints from abuse.
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP. Please try again later.',
    },
  },
});

/**
 * Stricter rate limiter for AI generation & query execution endpoints.
 */
export const queryRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'QUERY_RATE_LIMIT_EXCEEDED',
      message: 'Query rate limit exceeded. Please wait a moment before sending more requests.',
    },
  },
});
