import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"

const app = express()
app.use(express.static("public"))
const httpServer = createServer(app)

// Validate environment configurations on startup
const PORT_RAW = process.env.PORT || "3000"
if (isNaN(Number(PORT_RAW)) || parseInt(PORT_RAW, 10) <= 0) {
  console.error(`FATAL: Port environment configuration "${PORT_RAW}" is invalid. Must be a positive integer.`)
  process.exit(1)
}
const PORT = parseInt(PORT_RAW, 10)

const MAX_ROOM_SIZE_RAW = process.env.MAX_ROOM_SIZE || "2"
if (isNaN(Number(MAX_ROOM_SIZE_RAW)) || parseInt(MAX_ROOM_SIZE_RAW, 10) <= 0) {
  console.error(`FATAL: MAX_ROOM_SIZE environment configuration "${MAX_ROOM_SIZE_RAW}" is invalid. Must be a positive integer.`)
  process.exit(1)
}
const MAX_ROOM_SIZE = parseInt(MAX_ROOM_SIZE_RAW, 10)

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*"

// Simple IP-based Rate Limiter for room status checks to prevent abuse
const statusApiLimitCache = {}
const statusRateLimiter = (req, res, next) => {
  const ip = req.ip || req.headers["x-forwarded-for"] || req.socket.remoteAddress
  const now = Date.now()
  if (!statusApiLimitCache[ip]) {
    statusApiLimitCache[ip] = []
  }
  // Remove logs older than 1 minute
  statusApiLimitCache[ip] = statusApiLimitCache[ip].filter((time) => now - time < 60000)
  if (statusApiLimitCache[ip].length >= 100) {
    return res.status(429).json({
      success: false,
      error: "Too many requests. Please try again later."
    })
  }
  statusApiLimitCache[ip].push(now)
  next()
}

// Room code input validator (alphanumeric, length 1-10)
const isValidRoomCode = (roomCode) => {
  return typeof roomCode === "string" && /^[A-Z0-9]{1,10}$/.test(roomCode)
}

// Enable CORS for frontend requests
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", ALLOWED_ORIGIN)
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept")
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  if (req.method === "OPTIONS") {
    return res.sendStatus(200)
  }
  next()
})

const io = new Server(httpServer, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ["GET", "POST"],
  },
})

// Configure YSocketIO with configured client capacity limit check on handshake
const ySocketIO = new YSocketIO(io, {
  gcEnabled: true,
  authenticate: async (handshake) => {
    const roomCode = handshake.auth?.roomCode || handshake.query?.roomCode
    if (!roomCode || !isValidRoomCode(roomCode)) {
      console.log(`[auth] Rejected: Invalid or missing roomCode "${roomCode}" in handshake.`)
      return false
    }
    const nspName = `/yjs|${roomCode}`
    const clientCount = io.of(nspName).sockets.size
    console.log(`[auth] Client connecting to room ${roomCode}. Current active sockets: ${clientCount}`)
    if (clientCount >= MAX_ROOM_SIZE) {
      console.log(`[auth] Rejected: Room ${roomCode} is full (${clientCount}/${MAX_ROOM_SIZE}).`)
      return false
    }
    return true
  }
})
ySocketIO.initialize()

app.get("/health", (req, res) => {
  res.status(200).json({
    message: "OK",
    success: true,
  })
})

// Room capacity status API (with validation & rate limiting)
app.get("/api/room-status/:roomCode", statusRateLimiter, (req, res) => {
  const { roomCode } = req.params
  if (!isValidRoomCode(roomCode)) {
    return res.status(400).json({
      success: false,
      error: "Invalid room code format. Must be 1-10 alphanumeric characters."
    })
  }

  const nspName = `/yjs|${roomCode}`
  const clientCount = io.of(nspName).sockets.size
  res.status(200).json({
    roomCode,
    activeUsersCount: clientCount,
    maxRoomSize: MAX_ROOM_SIZE,
    isFull: clientCount >= MAX_ROOM_SIZE,
    success: true,
  })
})

httpServer.listen(PORT, () => {
  console.log(`Server Running at Port ${PORT}`)
  console.log(`Configured MAX_ROOM_SIZE is: ${MAX_ROOM_SIZE}`)
  if (ALLOWED_ORIGIN === "*") {
    console.warn("⚠️ WARNING: ALLOWED_ORIGIN is set to '*'. This allows any origin to access the server. For production environments, restrict this to your explicit frontend URL.")
  }
})
