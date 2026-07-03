import { purgeInactiveRooms } from "../services/dbService.js"

export const startCleanupJob = (ySocketIO) => {
  // Automatically purge rooms inactive for 30 days
  // Run once on startup, then daily
  try {
    const purgedCount = purgeInactiveRooms(30, ySocketIO)
    if (purgedCount > 0) {
      console.log(`[startup-cleanup] Purged ${purgedCount} inactive rooms on server startup.`)
    }
  } catch (err) {
    console.error("[startup-cleanup] Failed to run startup inactive room purge:", err)
  }

  const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000 // 24 hours
  setInterval(() => {
    try {
      console.log("[cron] Running scheduled cleanup of inactive rooms...")
      const purgedCount = purgeInactiveRooms(30, ySocketIO)
      if (purgedCount > 0) {
        console.log(`[cron] Successfully purged ${purgedCount} inactive rooms.`)
      }
    } catch (err) {
      console.error("[cron] Failed to run scheduled inactive room purge:", err)
    }
  }, PURGE_INTERVAL_MS)
}
