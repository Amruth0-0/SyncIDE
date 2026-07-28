import { ADMIN_SECRET_KEY } from "../config/env.js"

export const requireAdminToken = (req, res, next) => {
  const token = req.headers["x-admin-token"]
  if (!token || token !== ADMIN_SECRET_KEY) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Invalid or missing administrative token."
    })
  }
  next()
}
