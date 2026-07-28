// In-memory request log per IP for the room-status endpoint
const statusApiLimitCache = {}

// Clears out old entries every 5 minutes to prevent memory from growing indefinitely
const sweepTimer = setInterval(() => {
  const now = Date.now()
  for (const ip of Object.keys(statusApiLimitCache)) {
    const recent = statusApiLimitCache[ip].filter((time) => now - time < 60000)
    if (recent.length === 0) {
      delete statusApiLimitCache[ip]
    } else {
      statusApiLimitCache[ip] = recent
    }
  }
}, 5 * 60 * 1000)

// Prevents this timer from keeping the process alive during shutdown
sweepTimer.unref()

export const statusRateLimiter = (req, res, next) => {
  const ip = req.ip
  const now = Date.now()

  // Filter out timestamps older than 1 minute
  const recent = (statusApiLimitCache[ip] || []).filter((time) => now - time < 60000)

  if (recent.length >= 100) {
    return res.status(429).json({
      success: false,
      error: "Too many requests. Please try again later."
    })
  }

  recent.push(now)
  statusApiLimitCache[ip] = recent
  next()
}

