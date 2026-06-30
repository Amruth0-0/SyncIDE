import * as Y from "yjs"
import {
  getOrCreateRoom,
  getRoomUpdates,
  saveRoomUpdate,
  mergeRoomUpdates
} from "../services/dbService.js"

// Debounce buffers to avoid writing to database on every keystroke
const updateBuffers = new Map()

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

    ydoc.on("update", (update) => {
      try {
        queueRoomUpdate(roomCode, update)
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

