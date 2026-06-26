import Database from "better-sqlite3"
import path from "path"

const dbPath = process.env.DATABASE_PATH || "./database.sqlite"

console.log(`[db] Initializing SQLite database at: ${path.resolve(dbPath)}`)

const db = new Database(dbPath)

// Enable WAL mode for better concurrency and write performance
db.pragma("journal_mode = WAL")
// Enable foreign key support (must be explicitly enabled per connection in SQLite)
db.pragma("foreign_keys = ON")

// Initialize Schema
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

/**
 * Retrieves the database ID of a room. If the room does not exist, it creates a new one.
 * @param {string} roomCode 
 * @returns {number} The room's database ID
 */
export function getOrCreateRoom(roomCode) {
  const normalizedCode = roomCode.toUpperCase()
  const selectStmt = db.prepare("SELECT id FROM rooms WHERE room_code = ?")
  let room = selectStmt.get(normalizedCode)
  
  if (!room) {
    const insertStmt = db.prepare("INSERT INTO rooms (room_code) VALUES (?)")
    const info = insertStmt.run(normalizedCode)
    console.log(`[db] Created metadata for new room: ${normalizedCode}`)
    return info.lastInsertRowid
  }
  
  return room.id
}

/**
 * Retrieves all updates for a given room in chronological order.
 * @param {string} roomCode 
 * @returns {Uint8Array[]} Array of binary updates
 */
export function getRoomUpdates(roomCode) {
  const normalizedCode = roomCode.toUpperCase()
  const query = db.prepare(`
    SELECT ru.update_data 
    FROM room_updates ru
    JOIN rooms r ON ru.room_id = r.id
    WHERE r.room_code = ?
    ORDER BY ru.id ASC
  `)
  const rows = query.all(normalizedCode)
  return rows.map(row => new Uint8Array(row.update_data))
}

/**
 * Saves a binary Yjs update to the database and updates last active timestamp.
 * @param {string} roomCode 
 * @param {Uint8Array} updateData 
 */
export function saveRoomUpdate(roomCode, updateData) {
  const roomId = getOrCreateRoom(roomCode)
  
  const insertUpdate = db.prepare("INSERT INTO room_updates (room_id, update_data) VALUES (?, ?)")
  const updateActive = db.prepare("UPDATE rooms SET last_active_at = CURRENT_TIMESTAMP WHERE id = ?")
  
  // Perform inside a transaction for atomicity
  const transaction = db.transaction((id, data) => {
    insertUpdate.run(id, Buffer.from(data))
    updateActive.run(id)
  })
  
  transaction(roomId, updateData)
}

/**
 * Replaces all incremental updates for a room with a single merged update.
 * This keeps the database size clean and speeds up document reconstructions.
 * @param {string} roomCode 
 * @param {Uint8Array} mergedUpdateData 
 */
export function mergeRoomUpdates(roomCode, mergedUpdateData) {
  const roomId = getOrCreateRoom(roomCode)
  
  const deleteUpdates = db.prepare("DELETE FROM room_updates WHERE room_id = ?")
  const insertUpdate = db.prepare("INSERT INTO room_updates (room_id, update_data) VALUES (?, ?)")
  const updateActive = db.prepare("UPDATE rooms SET last_active_at = CURRENT_TIMESTAMP WHERE id = ?")
  
  const transaction = db.transaction((id, data) => {
    deleteUpdates.run(id)
    insertUpdate.run(id, Buffer.from(data))
    updateActive.run(id)
  })
  
  transaction(roomId, mergedUpdateData)
  console.log(`[db] Successfully merged and compacted updates for room: ${roomCode}`)
}

/**
 * Deletes a room and all its associated updates (handled by foreign key cascade).
 * @param {string} roomCode 
 * @returns {boolean} True if room was deleted, false otherwise
 */
export function deleteRoomData(roomCode) {
  const normalizedCode = roomCode.toUpperCase()
  const deleteStmt = db.prepare("DELETE FROM rooms WHERE room_code = ?")
  const info = deleteStmt.run(normalizedCode)
  if (info.changes > 0) {
    console.log(`[db] Deleted room and updates for room: ${normalizedCode}`)
    return true
  }
  return false
}

/**
 * Retrieves total number of rooms stored in the database.
 * @returns {number} Number of rooms
 */
export function getRoomCount() {
  const row = db.prepare("SELECT COUNT(*) as count FROM rooms").get()
  return row ? row.count : 0
}

/**
 * Automatically purges rooms that have been inactive for more than a set number of days.
 * @param {number} days 
 * @returns {number} The number of rooms purged
 */
export function purgeInactiveRooms(days) {
  const purgeStmt = db.prepare("DELETE FROM rooms WHERE last_active_at < datetime('now', '-' || ? || ' days')")
  const info = purgeStmt.run(days)
  if (info.changes > 0) {
    console.log(`[db] Purged ${info.changes} rooms inactive for over ${days} days.`)
  }
  return info.changes
}

export default db
