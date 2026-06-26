import * as Y from "yjs"
import {
  getOrCreateRoom,
  getRoomUpdates,
  saveRoomUpdate,
  mergeRoomUpdates
} from "../services/dbService.js"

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
        saveRoomUpdate(roomCode, update)
      } catch (err) {
        console.error(`[persistence] Error saving real-time update to database for ${roomCode}:`, err)
      }
    })
  },
  writeState: async (roomCode, ydoc) => {
    try {
      console.log(`[persistence] Merging and compacting database records for room: ${roomCode}`)
      const mergedUpdate = Y.encodeStateAsUpdate(ydoc)
      mergeRoomUpdates(roomCode, mergedUpdate)
    } catch (err) {
      console.error(`[persistence] Error compacting database updates for room ${roomCode}:`, err)
    }
  }
}
