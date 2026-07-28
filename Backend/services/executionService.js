// Tracks active and recent executions per room to enforce rate limits
const executionRegistry = new Map()

// Checks if a new execution is allowed for a room, and reserves the slot if so
export function tryAcquireExecution(roomCode) {
  if (!executionRegistry.has(roomCode)) {
    executionRegistry.set(roomCode, { activeCount: 0, timestamps: [] })
  }
  const reg = executionRegistry.get(roomCode)

  // Drop timestamps older than 60 seconds
  reg.timestamps = reg.timestamps.filter((t) => Date.now() - t < 60000)

  if (reg.activeCount >= 1) {
    return { allowed: false, reason: "There is already an active execution running in this room." }
  }
  if (reg.timestamps.length >= 5) {
    return { allowed: false, reason: "Maximum 5 executions per minute allowed per room." }
  }

  reg.activeCount++
  reg.timestamps.push(Date.now())
  return { allowed: true }
}

// Frees the execution slot once a run finishes or errors
export function releaseExecution(roomCode) {
  if (executionRegistry.has(roomCode)) {
    const reg = executionRegistry.get(roomCode)
    reg.activeCount = Math.max(0, reg.activeCount - 1)
  }
}
