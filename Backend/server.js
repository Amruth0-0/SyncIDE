import express from "express"
import { createServer } from "http"
import { PORT, MAX_ROOM_SIZE, ALLOWED_ORIGIN } from "./config/env.js"
import { corsMiddleware } from "./middlewares/cors.js"
import healthRouter from "./routes/healthRoutes.js"
import { createRoomRouter } from "./routes/roomRoutes.js"
import { setupSockets } from "./sockets/socketManager.js"
import { startCleanupJob } from "./jobs/cleanupJob.js"
import { flushAllBuffers } from "./sockets/yjsPersistence.js"

const app = express()

app.set("trust proxy", true)

// Serve the built frontend from the public folder
app.use(express.static("public"))

// Apply CORS rules
app.use(corsMiddleware)

const httpServer = createServer(app)

// Start Socket.IO and Yjs collaboration layer
const { io, ySocketIO } = setupSockets(httpServer)

// Register HTTP routes
app.use(healthRouter)
app.use("/api", createRoomRouter(io, ySocketIO))

// Run startup checks and kick off the daily room cleanup schedule
startCleanupJob(ySocketIO)

httpServer.listen(PORT, () => {
  console.log(`[startup] Listening on port ${PORT} | MAX_ROOM_SIZE: ${MAX_ROOM_SIZE}`)
  if (ALLOWED_ORIGIN === "*") {
    console.warn("[startup] WARNING: ALLOWED_ORIGIN is '*'. Restrict to your frontend URL in production.")
  }
})

const cleanupAndExit = () => {
  try {
    flushAllBuffers()
    console.log("[shutdown] Buffers flushed. Exiting.")
  } catch (err) {
    console.error("[shutdown] Error flushing buffers:", err)
  }
  process.exit(0)
}

process.on("SIGTERM", cleanupAndExit)
process.on("SIGINT", cleanupAndExit)
