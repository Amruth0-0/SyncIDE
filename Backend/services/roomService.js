import { deleteRoomData, purgeInactiveRooms, getRoomCount } from "./dbService.js"
import { MAX_ROOM_SIZE } from "../config/env.js"

// Returns how many users are currently connected to a room
export function getRoomClientCount(io, roomCode) {
  const nspName = `/yjs|${roomCode}`
  return io._nsps.has(nspName) ? io.of(nspName).sockets.size : 0
}

// Encapsulates room status logic & capacity calculations
export function getRoomStatusDetails(io, roomCode) {
  const clientCount = getRoomClientCount(io, roomCode)
  return {
    roomCode,
    activeUsersCount: clientCount,
    maxRoomSize: MAX_ROOM_SIZE,
    isFull: clientCount >= MAX_ROOM_SIZE,
  }
}

// Kicks all active users from a room and wipes its data from the database
export async function deleteRoom(ySocketIO, roomCode) {
  const activeDoc = ySocketIO.documents.get(roomCode)
  if (activeDoc) {
    console.log(`[room] Unloading active session: ${roomCode}`)
    await activeDoc.destroy()
  }
  return deleteRoomData(roomCode)
}

// Domain wrapper for purging stale/inactive rooms
export function purgeStaleRooms(days, ySocketIO) {
  return purgeInactiveRooms(days, ySocketIO)
}

export function getTotalRoomCount() {
  return getRoomCount()
}
