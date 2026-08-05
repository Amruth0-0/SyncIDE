import { Server } from "socket.io"
import { YSocketIO } from "y-socket.io/dist/server"
import { ALLOWED_ORIGIN } from "../config/env.js"
import { yjsPersistence } from "./yjsPersistence.js"
import { runCode } from "../services/sandboxService.js"
import { validateHandshake, releasePendingConnection } from "../services/roomSessionService.js"
import { tryAcquireExecution, releaseExecution } from "../services/executionService.js"

const executionRegistry = new Map() // roomCode -> { activeCount: number, timestamps: number[] }

export const setupSockets = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: ALLOWED_ORIGIN,
      methods: ["GET", "POST"],
    },
  })

  const ySocketIO = new YSocketIO(io, {
    gcEnabled: true,
    // Authentication is handled by custom middleware below
  })

  ySocketIO.persistence = yjsPersistence
  ySocketIO.initialize()

  // Connect authentication middleware
  ySocketIO.nsp.use(async (socket, next) => {
    try {
      await validateHandshake(socket.handshake, io)
      next()
    } catch (err) {
      console.log(`[auth] Connection rejected: ${err.message}`)
      next(new Error(err.message))
    }
  })

  ySocketIO.nsp.on("connection", (socket) => {
    const roomCode = socket.nsp.name.replace(/^\/yjs\|/, "").toUpperCase()
    releasePendingConnection(roomCode)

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
