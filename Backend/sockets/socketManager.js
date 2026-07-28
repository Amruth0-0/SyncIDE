import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"
import { ALLOWED_ORIGIN } from "../config/env.js"
import { yjsPersistence } from "./yjsPersistence.js"
import { runCode } from "../services/sandboxService.js"
import { validateHandshake, releasePendingConnection } from "../services/roomSessionService.js"
import { tryAcquireExecution, releaseExecution } from "../services/executionService.js"

const executionRegistry = new Map() // roomCode -> { activeCount: number, timestamps: number[] }
const pendingConnections = new Map() // roomCode -> count

export const setupSockets = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: ALLOWED_ORIGIN,
      methods: ["GET", "POST"],
    },
  })

  const ySocketIO = new YSocketIO(io, {
    gcEnabled: true,
    authenticate: (handshake) => validateHandshake(handshake, io),
  })

  ySocketIO.persistence = yjsPersistence
  ySocketIO.initialize()

  // Patch the YSocketIO middleware to properly forward auth errors to the client
  if (ySocketIO.nsp && ySocketIO.nsp.fns) {
    const originalMiddleware = ySocketIO.nsp.fns[0]
    ySocketIO.nsp.fns[0] = (socket, next) => {
      Promise.resolve(originalMiddleware(socket, next)).catch((err) => next(err))
    }
  }

  ySocketIO.nsp.on("connection", (socket) => {
    const roomCode = socket.nsp.name.replace(/^\/yjs\|/, "").toUpperCase()
    releasePendingConnection(roomCode)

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

      const { allowed, reason } = tryAcquireExecution(roomCode)
      if (!allowed) {
        socket.emit("execution-output", { type: "stderr", text: `Rate Limit Exceeded: ${reason}\n` })
        return
      }

      console.log(`[exec] Execute in room ${roomCode} (${language})`)
      const roomNsp = io.of(`/yjs|${roomCode}`)
      // Lock the Run button for all collaborators while code is running
      roomNsp.emit("execution-started")

      try {
        await runCode(code, language, (output) => roomNsp.emit("execution-output", output))
      } catch (err) {
        roomNsp.emit("execution-output", { type: "stderr", text: `Sandbox execution failed: ${err.message}\n` })
      } finally {
        releaseExecution(roomCode)
        roomNsp.emit("execution-finished")
      }
    })
  })


  return { io, ySocketIO }
}
