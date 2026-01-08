/**
 * Simple in-memory rate limiter
 * Limits requests per IP address to prevent abuse
 */

const requestCounts = new Map();
const WINDOW_MS = 60000; // 1 minute window
const MAX_REQUESTS = 5000; // Max 5000 requests per minute per IP (very generous limit)

// Cleanup old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of requestCounts.entries()) {
    if (now - data.firstRequest > WINDOW_MS) {
      requestCounts.delete(ip);
    }
  }
}, 5 * 60 * 1000);

export const rateLimiter = (req, res, next) => {
  // Get client IP (handle proxy headers)
  const ip = req.ip || 
             req.headers['x-forwarded-for'] || 
             req.headers['x-real-ip'] || 
             req.connection.remoteAddress;

  const now = Date.now();
  
  if (!requestCounts.has(ip)) {
    // First request from this IP
    requestCounts.set(ip, {
      count: 1,
      firstRequest: now
    });
    return next();
  }

  const data = requestCounts.get(ip);
  const timeSinceFirst = now - data.firstRequest;

  if (timeSinceFirst > WINDOW_MS) {
    // Window expired, reset counter
    requestCounts.set(ip, {
      count: 1,
      firstRequest: now
    });
    return next();
  }

  // Within the window
  data.count++;

  if (data.count > MAX_REQUESTS) {
    // Rate limit exceeded
    return res.status(429).json({
      error: 'Too many requests',
      message: `Rate limit exceeded. Maximum ${MAX_REQUESTS} requests per minute allowed.`,
      retryAfter: Math.ceil((WINDOW_MS - timeSinceFirst) / 1000) // seconds
    });
  }

  next();
};

// Stricter rate limit for authentication endpoints
export const authRateLimiter = (req, res, next) => {
  const ip = req.ip || 
             req.headers['x-forwarded-for'] || 
             req.headers['x-real-ip'] || 
             req.connection.remoteAddress;

  const authKey = `auth_${ip}`;
  const now = Date.now();
  const AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
  const MAX_AUTH_REQUESTS = 50; // Max 50 login attempts per 15 minutes (increased)

  if (!requestCounts.has(authKey)) {
    requestCounts.set(authKey, {
      count: 1,
      firstRequest: now
    });
    return next();
  }

  const data = requestCounts.get(authKey);
  const timeSinceFirst = now - data.firstRequest;

  if (timeSinceFirst > AUTH_WINDOW_MS) {
    requestCounts.set(authKey, {
      count: 1,
      firstRequest: now
    });
    return next();
  }

  data.count++;

  if (data.count > MAX_AUTH_REQUESTS) {
    return res.status(429).json({
      error: 'Too many login attempts',
      message: `Maximum ${MAX_AUTH_REQUESTS} login attempts per 15 minutes exceeded. Please try again later.`,
      retryAfter: Math.ceil((AUTH_WINDOW_MS - timeSinceFirst) / 1000)
    });
  }

  next();
};
