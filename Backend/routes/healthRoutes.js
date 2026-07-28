import { Router } from "express"
import { getRoomCount } from "../services/dbService.js"

const router = Router()

router.get("/health", (req, res) => {
  try {
    getRoomCount()
    res.status(200).json({ message: "OK", success: true })
  } catch (err) {
    console.error("[health] DB liveness check failed:", err)
    res.status(503).json({ message: "DB unavailable", success: false })
  }
})

export default router
