import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"
import { ALLOWED_ORIGIN, MAX_ROOM_SIZE } from "../config/env.js"
import { isValidRoomCode } from "../utils/validators.js"
import { yjsPersistence } from "./yjsPersistence.js"
import { runCode } from "../services/sandboxService.js"

const executionRegistry = new Map() // roomCode -> { activeCount: number, timestamps: number[] }
const pendingConnections = new Map() // roomCode -> count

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
      let roomCode = handshake.auth?.roomCode || handshake.query?.roomCode
      if (roomCode) roomCode = roomCode.toUpperCase()
      if (!roomCode || !isValidRoomCode(roomCode)) {
        console.log(`[auth] Rejected: Invalid or missing roomCode "${roomCode}" in handshake.`)
        throw new Error("INVALID_ROOM")
      }

      const nspName = `/yjs|${roomCode}`
      const sockets = Array.from(io.of(nspName).sockets.values())
      
      const userName = handshake.auth?.userName || handshake.query?.userName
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
          for (const oldSocket of existingSockets) {
            console.log(`[auth] Disconnecting old socket ${oldSocket.id} for reconnecting user "${userName}"`)
            oldSocket.disconnect(true)
            clientCount--
          }
        } else {
          console.log(`[auth] Rejected: Username "${userName}" is already taken in room ${roomCode}.`)
          throw new Error("USERNAME_TAKEN")
        }
      }

      const pending = pendingConnections.get(roomCode) || 0
      console.log(`[auth] Client connecting to room ${roomCode}. Active: ${clientCount}, Pending: ${pending}`)
      if (clientCount + pending >= MAX_ROOM_SIZE) {
        console.log(`[auth] Rejected: Room ${roomCode} is full (${clientCount + pending}/${MAX_ROOM_SIZE}).`)
        throw new Error("ROOM_FULL")
      }

      // Track connection as pending
      pendingConnections.set(roomCode, pending + 1)
      
      // Fallback cleanup timer in case socket fails to complete connection
      setTimeout(() => {
        const currentPending = pendingConnections.get(roomCode) || 0
        if (currentPending > 0) {
          pendingConnections.set(roomCode, currentPending - 1)
        }
      }, 10000)

      return true
    }
  })

  // Bind custom SQLite Yjs persistence
  ySocketIO.persistence = yjsPersistence
  ySocketIO.initialize()

  // Wrap namespace auth middleware to catch Promise rejections and pass error to next()
  if (ySocketIO.nsp && ySocketIO.nsp.fns) {
    const originalMiddleware = ySocketIO.nsp.fns[0]
    ySocketIO.nsp.fns[0] = (socket, next) => {
      Promise.resolve(originalMiddleware(socket, next)).catch((err) => {
        next(err)
      })
    }
  }

  // Setup dynamic namespace socket listener to capture custom run code events
  ySocketIO.nsp.on("connection", (socket) => {
    const roomCode = socket.nsp.name.replace(/^\/yjs\|/, "").toUpperCase()
    console.log(`[exec-socket] User ${socket.id} connected to room: ${roomCode}`)

    // Decrement pending connection count
    const pending = pendingConnections.get(roomCode) || 0
    pendingConnections.set(roomCode, Math.max(0, pending - 1))

    socket.on("execute", async ({ code, language }) => {
      if (language !== "javascript" && language !== "typescript") {
        socket.emit("execution-output", {
          type: "stderr",
          text: `Validation Error: Unsupported language "${language}". Only Javascript and Typescript executions are supported.\n`
        })
        return
      }

      if (!executionRegistry.has(roomCode)) {
        executionRegistry.set(roomCode, { activeCount: 0, timestamps: [] })
      }
      const registry = executionRegistry.get(roomCode)
      const now = Date.now()

      // Clean up timestamps older than 60 seconds
      registry.timestamps = registry.timestamps.filter((time) => now - time < 60000)

      if (registry.activeCount >= 1) {
        socket.emit("execution-output", {
          type: "stderr",
          text: "Rate Limit Exceeded: There is already an active execution running in this room.\n"
        })
        return
      }

      if (registry.timestamps.length >= 5) {
        socket.emit("execution-output", {
          type: "stderr",
          text: "Rate Limit Exceeded: Maximum 5 executions per minute allowed per room.\n"
        })
        return
      }

      // Track execution start
      registry.activeCount++
      registry.timestamps.push(now)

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
        if (executionRegistry.has(roomCode)) {
          executionRegistry.get(roomCode).activeCount = Math.max(0, executionRegistry.get(roomCode).activeCount - 1)
        }
        roomNsp.emit("execution-finished")
      }
    })
  })


  return { io, ySocketIO }
}
