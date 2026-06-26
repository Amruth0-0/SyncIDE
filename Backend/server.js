import express from "express"
import { createServer } from "http"
import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"
import * as Y from "yjs"
import {
  getOrCreateRoom,
  getRoomUpdates,
  saveRoomUpdate,
  mergeRoomUpdates,
  deleteRoomData,
  getRoomCount,
  purgeInactiveRooms
} from "./db.js"
import { runCode } from "./sandbox.js"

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

// Configure Custom SQLite-based Yjs Persistence
ySocketIO.persistence = {
  bindState: async (roomCode, ydoc) => {
    console.log(`[persistence] Binding SQLite storage for room: ${roomCode}`)
    try {
      // 1. Create or load room record in DB
      getOrCreateRoom(roomCode)
      // 2. Fetch and apply all stored updates to reconstruct document
      const updates = getRoomUpdates(roomCode)
      if (updates.length > 0) {
        console.log(`[persistence] Replaying ${updates.length} updates from DB for room: ${roomCode}`)
        for (const update of updates) {
          Y.applyUpdate(ydoc, update)
        }
      } else {
        console.log(`[persistence] Room ${roomCode} has no prior updates in DB.`)
      }
    } catch (err) {
      console.error(`[persistence] Error loading room state from database for ${roomCode}:`, err)
    }

    // 3. Register real-time update listener to save every new update
    ydoc.on("update", (update) => {
      try {
        saveRoomUpdate(roomCode, update)
      } catch (err) {
        console.error(`[persistence] Error saving real-time update to database for ${roomCode}:`, err)
      }
    })
  },
  writeState: async (roomCode, ydoc) => {
    // Optimization: When a room closes (all sockets disconnect), merge all
    // historical updates into a single snapshot update.
    try {
      console.log(`[persistence] Merging and compacting database records for room: ${roomCode}`)
      const mergedUpdate = Y.encodeStateAsUpdate(ydoc)
      mergeRoomUpdates(roomCode, mergedUpdate)
    } catch (err) {
      console.error(`[persistence] Error compacting database updates for room ${roomCode}:`, err)
    }
  }
}

ySocketIO.initialize()

// Setup dynamic namespace socket listener to capture custom run code events
ySocketIO.nsp.on("connection", (socket) => {
  // Extract the room code from the namespace name (e.g. "/yjs|ABC123" -> "ABC123")
  const roomCode = socket.nsp.name.replace(/^\/yjs\|/, "")
  console.log(`[exec-socket] User ${socket.id} connected to room: ${roomCode}`)

  socket.on("execute", async ({ code, language }) => {
    console.log(`[exec-socket] Execute request in room ${roomCode} (lang: ${language})`)
    // Resolve the specific child namespace for this room to broadcast to all its clients
    const roomNsp = io.of(`/yjs|${roomCode}`)

    // Broadcast execution started to lock the run buttons for all collaborators
    roomNsp.emit("execution-started")

    try {
      await runCode(code, language, (output) => {
        // Stream output in real-time to all collaborators
        roomNsp.emit("execution-output", output)
      })
    } catch (err) {
      roomNsp.emit("execution-output", {
        type: "stderr",
        text: `Sandbox execution failed: ${err.message}\n`
      })
    } finally {
      // Re-enable execution button for all collaborators
      roomNsp.emit("execution-finished")
    }
  })
})

// Load and report existing rooms count on startup
try {
  const existingCount = getRoomCount()
  console.log(`[startup] SQLite database initialized. Found ${existingCount} persistent rooms in storage.`)
} catch (err) {
  console.error("[startup] Failed to query existing rooms count:", err)
}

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

// REST endpoint to delete all records associated with a room
app.delete("/api/rooms/:roomCode", async (req, res) => {
  const { roomCode } = req.params
  if (!isValidRoomCode(roomCode)) {
    return res.status(400).json({
      success: false,
      error: "Invalid room code format. Must be 1-10 alphanumeric characters."
    })
  }

  const normalizedCode = roomCode.toUpperCase()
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
})

// Automatically purge rooms inactive for 30 days
// Run once on startup, then daily
try {
  const purgedCount = purgeInactiveRooms(30)
  if (purgedCount > 0) {
    console.log(`[startup-cleanup] Purged ${purgedCount} inactive rooms on server startup.`)
  }
} catch (err) {
  console.error("[startup-cleanup] Failed to run startup inactive room purge:", err)
}

const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000 // 24 hours
setInterval(() => {
  try {
    console.log("[cron] Running scheduled cleanup of inactive rooms...")
    const purgedCount = purgeInactiveRooms(30)
    if (purgedCount > 0) {
      console.log(`[cron] Successfully purged ${purgedCount} inactive rooms.`)
    }
  } catch (err) {
    console.error("[cron] Failed to run scheduled inactive room purge:", err)
  }
}, PURGE_INTERVAL_MS)

httpServer.listen(PORT, () => {
  console.log(`Server Running at Port ${PORT}`)
  console.log(`Configured MAX_ROOM_SIZE is: ${MAX_ROOM_SIZE}`)
  if (ALLOWED_ORIGIN === "*") {
    console.warn("⚠️ WARNING: ALLOWED_ORIGIN is set to '*'. This allows any origin to access the server. For production environments, restrict this to your explicit frontend URL.")
  }
})
