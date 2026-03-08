import rateLimit from 'express-rate-limit';

/**
 * Rate limiter for login endpoint
 * Limits to 5 attempts per 15 minutes per IP
 * Returns 429 Too Many Requests when limit exceeded
 */
export const loginRateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 5, // 5 requests per window
  message: 'Too many login attempts, please try again later',
  statusCode: 429, // Explicitly set 429 status code
  standardHeaders: true,
  legacyHeaders: false,
  // Skip successful requests from counting against the limit
  skipSuccessfulRequests: false,
  // Use IP address as key
  keyGenerator: (req) => {
    return req.ip || req.connection.remoteAddress;
  },
  // Custom handler to return JSON response
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many login attempts, please try again later'
    });
  }
});

/**
 * General API rate limiter
 * More permissive for general API usage
 */
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false
});
