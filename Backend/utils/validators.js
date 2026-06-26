// Room code input validator (alphanumeric, length 1-10)
export const isValidRoomCode = (roomCode) => {
  return typeof roomCode === "string" && /^[A-Z0-9]{1,10}$/.test(roomCode)
}
