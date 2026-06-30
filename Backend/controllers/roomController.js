import { isValidRoomCode } from "../utils/validators.js"
import { deleteRoomData } from "../services/dbService.js"
import { MAX_ROOM_SIZE, ADMIN_SECRET_KEY } from "../config/env.js"

export const getRoomStatus = (io) => (req, res) => {
  const roomCode = (req.params.roomCode || "").toUpperCase()
  if (!isValidRoomCode(roomCode)) {
    return res.status(400).json({
      success: false,
      error: "Invalid room code format. Must be 1-10 alphanumeric characters."
    })
  }

  const nspName = `/yjs|${roomCode}`
  const nspExists = io._nsps.has(nspName)
  const clientCount = nspExists ? io.of(nspName).sockets.size : 0
  
  res.status(200).json({
    roomCode,
    activeUsersCount: clientCount,
    maxRoomSize: MAX_ROOM_SIZE,
    isFull: clientCount >= MAX_ROOM_SIZE,
    success: true,
  })
}

export const deleteRoom = (ySocketIO) => async (req, res) => {
  const adminToken = req.headers["x-admin-token"]
  if (!adminToken || adminToken !== ADMIN_SECRET_KEY) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Invalid or missing administrative token."
    })
  }

  const roomCode = (req.params.roomCode || "").toUpperCase()
  if (!isValidRoomCode(roomCode)) {
    return res.status(400).json({
      success: false,
      error: "Invalid room code format. Must be 1-10 alphanumeric characters."
    })
  }

  const normalizedCode = roomCode
  console.log(`[api] Received request to delete room data for: ${normalizedCode}`)

  try {
    // 1. Destroy and unload in-memory document if active (this will force-disconnect active clients)
    const activeDoc = ySocketIO.documents.get(normalizedCode)
    if (activeDoc) {
      console.log(`[api] Unloading in-memory document for room: ${normalizedCode}`)
      await activeDoc.destroy()
    }

    // 2. Delete all room data from the database
    const wasDeleted = deleteRoomData(normalizedCode)

    if (wasDeleted) {
      return res.status(200).json({
        success: true,
        message: `Successfully deleted all data for room ${normalizedCode}.`
      })
    } else {
      return res.status(404).json({
        success: false,
        error: `Room ${normalizedCode} was not found in the persistent store.`
      })
    }
  } catch (err) {
    console.error(`[api] Failed to delete room ${normalizedCode}:`, err)
    return res.status(500).json({
      success: false,
      error: "Internal server error during room deletion."
    })
  }
}

