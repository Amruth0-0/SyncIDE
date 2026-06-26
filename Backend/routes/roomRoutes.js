import { Router } from "express"
import { getRoomStatus, deleteRoom } from "../controllers/roomController.js"
import { statusRateLimiter } from "../middlewares/rateLimiter.js"

export const createRoomRouter = (io, ySocketIO) => {
  const router = Router()
  router.get("/room-status/:roomCode", statusRateLimiter, getRoomStatus(io))
  router.delete("/rooms/:roomCode", deleteRoom(ySocketIO))
  return router
}
