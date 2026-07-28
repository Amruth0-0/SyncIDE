import { Router } from "express"
import { getRoomStatus, deleteRoomHandler } from "../controllers/roomController.js"
import { statusRateLimiter } from "../middlewares/rateLimiter.js"
import { requireAdminToken } from "../middlewares/adminAuth.js"

export const createRoomRouter = (io, ySocketIO) => {
  const router = Router()
  router.get("/room-status/:roomCode", statusRateLimiter, getRoomStatus(io))
  router.delete("/rooms/:roomCode", requireAdminToken, deleteRoomHandler(ySocketIO))
  return router
}
