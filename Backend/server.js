import express from "express"
import { createServer } from "http"
import { PORT, MAX_ROOM_SIZE, ALLOWED_ORIGIN } from "./config/env.js"
import { corsMiddleware } from "./middlewares/cors.js"
import healthRouter from "./routes/healthRoutes.js"
import { createRoomRouter } from "./routes/roomRoutes.js"
import { setupSockets } from "./sockets/socketManager.js"
import { startCleanupJob } from "./jobs/cleanupJob.js"
import { getRoomCount } from "./services/dbService.js"

const app = express()

// Serve static assets from public folder
app.use(express.static("public"))

// Apply custom CORS policies
app.use(corsMiddleware)

const httpServer = createServer(app)

// Setup Socket.io services and Yjs real-time collaboration bindings
const { io, ySocketIO } = setupSockets(httpServer)

// Bind routes
app.use(healthRouter)
app.use("/api", createRoomRouter(io, ySocketIO))

// Load and report existing rooms count on startup
try {
  const existingCount = getRoomCount()
  console.log(`[startup] SQLite database initialized. Found ${existingCount} persistent rooms in storage.`)
} catch (err) {
  console.error("[startup] Failed to query existing rooms count:", err)
}

// Start daily task cleanup schedulers
startCleanupJob()

httpServer.listen(PORT, () => {
  console.log(`Server Running at Port ${PORT}`)
  console.log(`Configured MAX_ROOM_SIZE is: ${MAX_ROOM_SIZE}`)
  if (ALLOWED_ORIGIN === "*") {
    console.warn("⚠️ WARNING: ALLOWED_ORIGIN is set to '*'. This allows any origin to access the server. For production environments, restrict this to your explicit frontend URL.")
  }
})
