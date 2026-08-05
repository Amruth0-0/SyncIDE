import { purgeStaleRooms, getTotalRoomCount } from "../services/roomService.js"

export const startCleanupJob = (ySocketIO) => {
  // Report DB state and purge stale rooms on startup
  try {
    const existingCount = getTotalRoomCount()
    console.log(`[startup] SQLite ready — ${existingCount} persistent rooms loaded.`)
    const purgedCount = purgeStaleRooms(30, ySocketIO)
    if (purgedCount > 0) {
      console.log(`[startup] Purged ${purgedCount} inactive rooms.`)
    }
  } catch (err) {
    console.error("[startup] Initialisation error:", err)
  }

  const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000 // 24 hours
  // Prevents this timer from keeping the process alive during shutdown
  setInterval(() => {
    try {
      const purgedCount = purgeStaleRooms(30, ySocketIO)
      if (purgedCount > 0) {
        console.log(`[cron] Purged ${purgedCount} inactive rooms.`)
      }
    } catch (err) {
      console.error("[cron] Failed to run scheduled inactive room purge:", err)
    }
  }, PURGE_INTERVAL_MS).unref()
}
