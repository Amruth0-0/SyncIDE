import { isValidRoomCode } from "../utils/validators.js"
import { MAX_ROOM_SIZE } from "../config/env.js"

// Tracks users who have passed auth but haven't fully connected yet
const pendingConnections = new Map()

// Validates a new socket connection: checks room code, username availability, and capacity
export async function validateHandshake(handshake, io) {
  let roomCode = handshake.auth?.roomCode || handshake.query?.roomCode
  if (roomCode) roomCode = roomCode.toUpperCase()

  if (!roomCode || !isValidRoomCode(roomCode)) {
    console.log(`[auth] Rejected: invalid roomCode "${roomCode}"`)
    throw new Error("INVALID_ROOM")
  }

  const nspName = `/yjs|${roomCode}`
  const sockets = Array.from(io.of(nspName).sockets.values())

  const rawUserName = handshake.auth?.userName || handshake.query?.userName
  const userName = typeof rawUserName === "string" ? rawUserName.trim() : ""

  if (!userName || userName.length < 2) {
    console.log(`[auth] Rejected: invalid or empty userName "${rawUserName}"`)
    throw new Error("INVALID_USERNAME")
  }

  const sessionUuid = handshake.auth?.sessionUuid || handshake.query?.sessionUuid

  const isAlreadyConnected = sockets.some(
    (s) => s.handshake.auth?.userName === userName || s.handshake.query?.userName === userName
  )

  let clientCount = sockets.length
  if (isAlreadyConnected && userName) {
    const existingSockets = sockets.filter(
      (s) => s.handshake.auth?.userName === userName || s.handshake.query?.userName === userName
    )
    const hasMatchingUuid = existingSockets.some(
      (s) => (s.handshake.auth?.sessionUuid || s.handshake.query?.sessionUuid) === sessionUuid
    )

    if (hasMatchingUuid) {
      // Same user reconnecting — disconnect their old socket first
      for (const oldSocket of existingSockets) {
        oldSocket.disconnect(true)
        clientCount--
      }
    } else {
      console.log(`[auth] Rejected: username "${userName}" already taken in room ${roomCode}`)
      throw new Error("USERNAME_TAKEN")
    }
  }

  const pending = pendingConnections.get(roomCode) || 0
  if (clientCount + pending >= MAX_ROOM_SIZE) {
    console.log(`[auth] Room ${roomCode} full (${clientCount + pending}/${MAX_ROOM_SIZE}) — rejected.`)
    throw new Error("ROOM_FULL")
  }

  pendingConnections.set(roomCode, pending + 1)

  // Safety fallback: clear the pending slot if the socket never fully connects
  setTimeout(() => {
    const current = pendingConnections.get(roomCode) || 0
    if (current > 0) pendingConnections.set(roomCode, current - 1)
  }, 10000).unref()

  return true
}

// Called once a socket is fully connected, to clear its pending slot
export function releasePendingConnection(roomCode) {
  const pending = pendingConnections.get(roomCode) || 0
  pendingConnections.set(roomCode, Math.max(0, pending - 1))
}
