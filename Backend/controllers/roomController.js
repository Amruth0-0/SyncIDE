import { isValidRoomCode } from "../utils/validators.js"
import { getRoomClientCount, deleteRoom } from "../services/roomService.js"
import { MAX_ROOM_SIZE } from "../config/env.js"

export const getRoomStatus = (io) => (req, res) => {
  const roomCode = (req.params.roomCode || "").toUpperCase()
  if (!isValidRoomCode(roomCode)) {
    return res.status(400).json({
      success: false,
      error: "Invalid room code format. Must be 1-10 alphanumeric characters."
    })
  }

  const clientCount = getRoomClientCount(io, roomCode)
  res.status(200).json({
    roomCode,
    activeUsersCount: clientCount,
    maxRoomSize: MAX_ROOM_SIZE,
    isFull: clientCount >= MAX_ROOM_SIZE,
    success: true,
  })
}

export const deleteRoomHandler = (ySocketIO) => async (req, res) => {
  const roomCode = (req.params.roomCode || "").toUpperCase()
  if (!isValidRoomCode(roomCode)) {
    return res.status(400).json({
      success: false,
      error: "Invalid room code format. Must be 1-10 alphanumeric characters."
    })
  }

  try {
    // Kick active users out and wipe the room from the database
    const wasDeleted = await deleteRoom(ySocketIO, roomCode)
    if (wasDeleted) {
      return res.status(200).json({ success: true, message: `Room ${roomCode} deleted.` })
    } else {
      return res.status(404).json({ success: false, error: `Room ${roomCode} not found.` })
    }
  } catch (err) {
    console.error(`[api] Failed to delete room ${roomCode}:`, err)
    return res.status(500).json({ success: false, error: "Internal server error during room deletion." })
  }
}

