import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"
import { ALLOWED_ORIGIN, MAX_ROOM_SIZE } from "../config/env.js"
import { isValidRoomCode } from "../utils/validators.js"
import { yjsPersistence } from "./yjsPersistence.js"
import { runCode } from "../services/sandboxService.js"

export const setupSockets = (httpServer) => {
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

  // Bind custom SQLite Yjs persistence
  ySocketIO.persistence = yjsPersistence
  ySocketIO.initialize()

  // Setup dynamic namespace socket listener to capture custom run code events
  ySocketIO.nsp.on("connection", (socket) => {
    const roomCode = socket.nsp.name.replace(/^\/yjs\|/, "")
    console.log(`[exec-socket] User ${socket.id} connected to room: ${roomCode}`)

    socket.on("execute", async ({ code, language }) => {
      console.log(`[exec-socket] Execute request in room ${roomCode} (lang: ${language})`)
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
        roomNsp.emit("execution-finished")
      }
    })
  })

  return { io, ySocketIO }
}
