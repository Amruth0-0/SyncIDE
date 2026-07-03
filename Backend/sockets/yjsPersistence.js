import * as Y from "yjs"
import {
  getOrCreateRoom,
  getRoomUpdates,
  saveRoomUpdate,
  mergeRoomUpdates
} from "../services/dbService.js"

// Debounce buffers to avoid writing to database on every keystroke
const updateBuffers = new Map()
// Keep track of change counts per room to trigger compaction
const changeCounters = new Map()
// Keep track of compaction interval timers per room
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
      console.error(`[persistence] Failed to flush debounced updates for room ${roomCode}:`, err)
    }
  }
}

export function flushAllBuffers() {
  console.log(`[persistence] Flushing all pending room update buffers...`)
  for (const roomCode of Array.from(updateBuffers.keys())) {
    flushRoomUpdates(roomCode)
  }
}

export const yjsPersistence = {
  bindState: async (roomCode, ydoc) => {
    console.log(`[persistence] Binding SQLite storage for room: ${roomCode}`)
    try {
      getOrCreateRoom(roomCode)
      const updates = getRoomUpdates(roomCode)
      if (updates.length > 0) {
        console.log(`[persistence] Replaying ${updates.length} updates from DB for room: ${roomCode}`)
        for (const update of updates) {
          Y.applyUpdate(ydoc, update)
        }
      } else {
        console.log(`[persistence] Room ${roomCode} has no prior updates in DB.`)
      }
    } catch (err) {
      console.error(`[persistence] Error loading room state from database for ${roomCode}:`, err)
    }

    changeCounters.set(roomCode, 0)

    if (!compactionIntervals.has(roomCode)) {
      const interval = setInterval(() => {
        console.log(`[persistence] 5-minute timer reached: Compacting database for room: ${roomCode}`)
        yjsPersistence.writeState(roomCode, ydoc)
      }, 5 * 60 * 1000)
      compactionIntervals.set(roomCode, interval)
    }

    ydoc.on("destroy", () => {
      console.log(`[persistence] Y.Doc destroyed. Clearing intervals and counters for room: ${roomCode}`)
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
        if (count >= 100) {
          changeCounters.set(roomCode, 0)
          console.log(`[persistence] 100 changes reached: Compacting database for room: ${roomCode}`)
          yjsPersistence.writeState(roomCode, ydoc)
        }
      } catch (err) {
        console.error(`[persistence] Error saving real-time update to database for ${roomCode}:`, err)
      }
    })
  },
  writeState: async (roomCode, ydoc) => {
    try {
      // Flush any pending debounced updates first
      flushRoomUpdates(roomCode)
      
      console.log(`[persistence] Merging and compacting database records for room: ${roomCode}`)
      const mergedUpdate = Y.encodeStateAsUpdate(ydoc)
      mergeRoomUpdates(roomCode, mergedUpdate)
    } catch (err) {
      console.error(`[persistence] Error compacting database updates for room ${roomCode}:`, err)
    }
  }
}

