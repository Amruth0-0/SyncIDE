import { deleteRoomData } from "./dbService.js"

// Returns how many users are currently connected to a room
export function getRoomClientCount(io, roomCode) {
  const nspName = `/yjs|${roomCode}`
  return io._nsps.has(nspName) ? io.of(nspName).sockets.size : 0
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
