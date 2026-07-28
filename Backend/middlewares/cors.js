import { ALLOWED_ORIGIN } from "../config/env.js"

export const corsMiddleware = (req, res, next) => {
  res.header("Access-Control-Allow-Origin", ALLOWED_ORIGIN)
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, x-admin-token")
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, DELETE")
  if (req.method === "OPTIONS") {
    return res.sendStatus(200)
  }
  next()
}
