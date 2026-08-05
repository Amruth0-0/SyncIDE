// Room code input validator (alphanumeric, length 5)
export const isValidRoomCode = (roomCode) => {
  return typeof roomCode === "string" && /^[A-Z0-9]{5}$/.test(roomCode)
}
