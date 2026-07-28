const PORT_RAW = process.env.PORT || "3000"
if (isNaN(Number(PORT_RAW)) || parseInt(PORT_RAW, 10) <= 0) {
  console.error(`FATAL: Port environment configuration "${PORT_RAW}" is invalid. Must be a positive integer.`)
  process.exit(1)
}
export const PORT = parseInt(PORT_RAW, 10)

const MAX_ROOM_SIZE_RAW = process.env.MAX_ROOM_SIZE || "2"
if (isNaN(Number(MAX_ROOM_SIZE_RAW)) || parseInt(MAX_ROOM_SIZE_RAW, 10) <= 0) {
  console.error(`FATAL: MAX_ROOM_SIZE environment configuration "${MAX_ROOM_SIZE_RAW}" is invalid. Must be a positive integer.`)
  process.exit(1)
}
export const MAX_ROOM_SIZE = parseInt(MAX_ROOM_SIZE_RAW, 10)

export const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*"

export const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY
if (!ADMIN_SECRET_KEY) {
  console.warn("WARNING: ADMIN_SECRET_KEY is not set. Admin endpoints are unprotected.")
}
