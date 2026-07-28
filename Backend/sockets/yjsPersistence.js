import * as Y from "yjs"
import {
  getOrCreateRoom,
  getRoomUpdates,
  saveRoomUpdate,
  mergeRoomUpdates
} from "../services/dbService.js"

// Holds pending updates per room — flushed to DB after 1 second of inactivity
const updateBuffers = new Map()
// Counts edits per room to trigger periodic compaction
const changeCounters = new Map()
// Periodic compaction timer handles per room
const compactionIntervals = new Map()

function queueRoomUpdate(roomCode, update) {
  if (!updateBuffers.has(roomCode)) {
    updateBuffers.set(roomCode, { updates: [], timeout: null })
  }
  const buffer = updateBuffers.get(roomCode)
  buffer.updates.push(update)

  if (!buffer.timeout) {
    buffer.timeout = setTimeout(() => {
      flushRoomUpdates(roomCode)
    }, 1000)
  }
}

function flushRoomUpdates(roomCode) {
  const buffer = updateBuffers.get(roomCode)
  if (!buffer) return

  const updatesToFlush = buffer.updates
  buffer.updates = []
  
  if (buffer.timeout) {
    clearTimeout(buffer.timeout)
  }
  updateBuffers.delete(roomCode)

  if (updatesToFlush.length > 0) {
    try {
      const mergedUpdate = Y.mergeUpdates(updatesToFlush)
      saveRoomUpdate(roomCode, mergedUpdate)
    } catch (err) {
      console.error(`[persistence] Failed to flush updates for room ${roomCode}:`, err)
    }
  }
}

// Writes all pending in-memory updates to the database immediately (used on shutdown)
export function flushAllBuffers() {
  console.log(`[persistence] Flushing all pending room update buffers...`)
  for (const roomCode of Array.from(updateBuffers.keys())) {
    flushRoomUpdates(roomCode)
  }
}

export const yjsPersistence = {
  // Called when a room is opened — loads its history from the DB into the live document
  bindState: async (roomCode, ydoc) => {
    try {
      getOrCreateRoom(roomCode)
      const updates = getRoomUpdates(roomCode)
      if (updates.length > 0) {
        console.log(`[persistence] Room ${roomCode}: replaying ${updates.length} updates from DB.`)
        for (const update of updates) {
          Y.applyUpdate(ydoc, update)
        }
      }
    } catch (err) {
      console.error(`[persistence] Error loading room state for ${roomCode}:`, err)
    }

    changeCounters.set(roomCode, 0)

    // Compact the DB every 5 minutes to keep record counts low
    if (!compactionIntervals.has(roomCode)) {
      const interval = setInterval(() => {
        yjsPersistence.writeState(roomCode, ydoc)
      }, 5 * 60 * 1000)
      compactionIntervals.set(roomCode, interval)
    }

    // Clean up timers when the document is closed
    ydoc.on("destroy", () => {
      const interval = compactionIntervals.get(roomCode)
      if (interval) {
        clearInterval(interval)
        compactionIntervals.delete(roomCode)
      }
      changeCounters.delete(roomCode)
    })

    ydoc.on("update", (update) => {
      try {
        queueRoomUpdate(roomCode, update)
        
        let count = (changeCounters.get(roomCode) || 0) + 1
        changeCounters.set(roomCode, count)
        // Also compact after every 100 edits
        if (count >= 100) {
          changeCounters.set(roomCode, 0)
          yjsPersistence.writeState(roomCode, ydoc)
        }
      } catch (err) {
        console.error(`[persistence] Error saving update for room ${roomCode}:`, err)
      }
    })
  },
  // Flushes pending updates and writes the full document state to the DB
  writeState: async (roomCode, ydoc) => {
    try {
      flushRoomUpdates(roomCode)
      const mergedUpdate = Y.encodeStateAsUpdate(ydoc)
      mergeRoomUpdates(roomCode, mergedUpdate)
    } catch (err) {
      console.error(`[persistence] Error compacting updates for room ${roomCode}:`, err)
    }
  }
}

