import { Router } from "express"

const router = Router()

router.get("/health", (req, res) => {
  res.status(200).json({
    message: "OK",
    success: true,
  })
})

export default router
