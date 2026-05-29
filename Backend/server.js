import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"

const app = express()
const httpServer = createServer(app)

// Enable CORS for frontend requests
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*")
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept")
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  if (req.method === "OPTIONS") {
    return res.sendStatus(200)
  }
  next()
})

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
})

// Configure YSocketIO with a 2-client capacity limit check on handshake
const ySocketIO = new YSocketIO(io, {
  gcEnabled: true,
  authenticate: async (handshake) => {
    const roomCode = handshake.auth?.roomCode || handshake.query?.roomCode
    if (!roomCode) {
      console.log("[auth] Rejected: No roomCode provided in handshake.")
      return false
    }
    const nspName = `/yjs|${roomCode}`
    const clientCount = io.of(nspName).sockets.size
    console.log(`[auth] Client connecting to room ${roomCode}. Current active sockets: ${clientCount}`)
    if (clientCount >= 2) {
      console.log(`[auth] Rejected: Room ${roomCode} is full (${clientCount}/2).`)
      return false
    }
    return true
  }
})
ySocketIO.initialize()

app.get("/", (req, res) => {
  res.status(200).json({
    message: "Hello World!",
    success: true,
  })
})

app.get("/health", (req, res) => {
  res.status(200).json({
    message: "OK",
    success: true,
  })
})

// Room capacity status API
app.get("/api/room-status/:roomCode", (req, res) => {
  const { roomCode } = req.params
  const nspName = `/yjs|${roomCode}`
  const clientCount = io.of(nspName).sockets.size
  res.status(200).json({
    roomCode,
    activeUsersCount: clientCount,
    isFull: clientCount >= 2,
    success: true,
  })
})

httpServer.listen(3000, () => {
  console.log("Server Running at Port 3000")
})

