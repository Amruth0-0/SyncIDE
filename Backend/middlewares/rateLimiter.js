// Simple IP-based Rate Limiter for room status checks to prevent abuse
const statusApiLimitCache = {}

// Periodically sweep the rate limit cache to prevent memory leaks
setInterval(() => {
  const now = Date.now()
  for (const ip of Object.keys(statusApiLimitCache)) {
    statusApiLimitCache[ip] = statusApiLimitCache[ip].filter((time) => now - time < 60000)
    if (statusApiLimitCache[ip].length === 0) {
      delete statusApiLimitCache[ip]
    }
  }
}, 5 * 60 * 1000)

export const statusRateLimiter = (req, res, next) => {
  const ip = req.ip
  const now = Date.now()
  if (!statusApiLimitCache[ip]) {
    statusApiLimitCache[ip] = []
  }
  // Remove logs older than 1 minute
  statusApiLimitCache[ip] = statusApiLimitCache[ip].filter((time) => now - time < 60000)
  if (statusApiLimitCache[ip].length === 0) {
    delete statusApiLimitCache[ip]
  }

  if (statusApiLimitCache[ip] && statusApiLimitCache[ip].length >= 100) {
    return res.status(429).json({
      success: false,
      error: "Too many requests. Please try again later."
    })
  }
  if (!statusApiLimitCache[ip]) {
    statusApiLimitCache[ip] = []
  }
  statusApiLimitCache[ip].push(now)
  next()
}

