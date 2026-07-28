import Database from "better-sqlite3"
import path from "path"
import fs from "fs"

const dbPath = process.env.DATABASE_PATH || "/app/data/database.sqlite"
const dbDir = path.dirname(dbPath)
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true })
}

console.log(`[db] Initializing SQLite database at: ${path.resolve(dbPath)}`)

const db = new Database(dbPath)

// Use WAL mode for better read/write performance
db.pragma("journal_mode = WAL")
// Enforce foreign key rules on this connection
db.pragma("foreign_keys = ON")

// Create tables if they don't exist yet
db.exec(`
  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_code TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_active_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS room_updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    update_data BLOB NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_rooms_room_code ON rooms(room_code);
  CREATE INDEX IF NOT EXISTS idx_room_updates_room_id ON room_updates(room_id);
`)

// Reusable prepared statements
const selectRoomStmt = db.prepare("SELECT id FROM rooms WHERE room_code = ?")
const insertRoomStmt = db.prepare("INSERT INTO rooms (room_code) VALUES (?)")
const selectRoomUpdatesStmt = db.prepare(`
  SELECT ru.update_data 
  FROM room_updates ru
  JOIN rooms r ON ru.room_id = r.id
  WHERE r.room_code = ?
  ORDER BY ru.id ASC
`)
const insertRoomUpdateStmt = db.prepare("INSERT INTO room_updates (room_id, update_data) VALUES (?, ?)")
const updateActiveRoomStmt = db.prepare("UPDATE rooms SET last_active_at = CURRENT_TIMESTAMP WHERE id = ?")
const deleteRoomUpdatesStmt = db.prepare("DELETE FROM room_updates WHERE room_id = ?")
const deleteRoomStmt = db.prepare("DELETE FROM rooms WHERE room_code = ?")
const getRoomCountStmt = db.prepare("SELECT COUNT(*) as count FROM rooms")
const selectInactiveRoomsStmt = db.prepare("SELECT id, room_code FROM rooms WHERE last_active_at < datetime('now', '-' || ? || ' days')")

// Grouped writes wrapped in transactions to keep data consistent
const saveRoomUpdateTx = db.transaction((id, data) => {
  insertRoomUpdateStmt.run(id, Buffer.from(data))
  updateActiveRoomStmt.run(id)
})

const mergeRoomUpdatesTx = db.transaction((id, data) => {
  deleteRoomUpdatesStmt.run(id)
  insertRoomUpdateStmt.run(id, Buffer.from(data))
  updateActiveRoomStmt.run(id)
})

// Returns the DB id for a room, creating it if it doesn't exist yet
export function getOrCreateRoom(roomCode) {
  const normalizedCode = roomCode.toUpperCase()
  let room = selectRoomStmt.get(normalizedCode)
  
  if (!room) {
    const info = insertRoomStmt.run(normalizedCode)
    return info.lastInsertRowid
  }
  
  return room.id
}

// Returns all saved updates for a room in the order they were written
export function getRoomUpdates(roomCode) {
  const normalizedCode = roomCode.toUpperCase()
  const rows = selectRoomUpdatesStmt.all(normalizedCode)
  return rows.map(row => new Uint8Array(row.update_data))
}

// Saves a new update chunk for a room and refreshes its last-active time
export function saveRoomUpdate(roomCode, updateData) {
  const roomId = getOrCreateRoom(roomCode)
  saveRoomUpdateTx(roomId, updateData)
}

// Collapses all saved updates for a room into a single compacted record
export function mergeRoomUpdates(roomCode, mergedUpdateData) {
  const roomId = getOrCreateRoom(roomCode)
  mergeRoomUpdatesTx(roomId, mergedUpdateData)
}

// Deletes a room and all its update history
export function deleteRoomData(roomCode) {
  const normalizedCode = roomCode.toUpperCase()
  const info = deleteRoomStmt.run(normalizedCode)
  if (info.changes > 0) {
    console.log(`[db] Deleted room and updates for room: ${normalizedCode}`)
    return true
  }
  return false
}

// Returns how many rooms are currently stored
export function getRoomCount() {
  const row = getRoomCountStmt.get()
  return row ? row.count : 0
}

// Deletes rooms that haven't been used in the given number of days; skips rooms still open in memory
export function purgeInactiveRooms(days, ySocketIO) {
  const inactiveRooms = selectInactiveRoomsStmt.all(days)
  let purgedCount = 0

  for (const room of inactiveRooms) {
    const roomCode = room.room_code
    const isActiveInMemory = ySocketIO && ySocketIO.documents && ySocketIO.documents.has(roomCode)

    if (isActiveInMemory) {
      updateActiveRoomStmt.run(room.id)
    } else {
      deleteRoomStmt.run(roomCode)
      purgedCount++
    }
  }

  if (purgedCount > 0) {
    console.log(`[db] Purged ${purgedCount} rooms inactive for over ${days} days.`)
  }
  return purgedCount
}

export default db

