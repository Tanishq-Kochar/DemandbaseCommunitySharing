const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'campusshare.db');
const db = new Database(dbPath);

// Enable WAL mode and foreign key constraints
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function ensureColumn(tableName, columnName, columnDefSql) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefSql}`);
  }
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      block_location TEXT NOT NULL,
      trust_score REAL DEFAULT 5.0,
      completed_returns INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      category TEXT NOT NULL,
      condition TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'borrowed')),
      priority_policy TEXT NOT NULL DEFAULT 'fcfs',
      priority_config TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS borrow_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      borrower_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected', 'returned', 'cancelled')),
      returned_late INTEGER DEFAULT 0,
      urgency_level INTEGER DEFAULT NULL,
      purpose TEXT DEFAULT '',
      urgency_reason TEXT DEFAULT '',
      estimated_hours REAL DEFAULT NULL,
      pickup_block TEXT DEFAULT '',
      return_commitment TEXT DEFAULT '',
      custom_answers TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (borrower_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS request_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (request_id) REFERENCES borrow_requests(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe non-destructive migrations for existing SQLite databases
  ensureColumn('items', 'priority_policy', "TEXT NOT NULL DEFAULT 'fcfs'");
  ensureColumn('items', 'priority_config', "TEXT DEFAULT '{}'");

  ensureColumn('borrow_requests', 'returned_late', 'INTEGER DEFAULT 0');
  ensureColumn('borrow_requests', 'urgency_level', 'INTEGER DEFAULT NULL');
  ensureColumn('borrow_requests', 'purpose', "TEXT DEFAULT ''");
  ensureColumn('borrow_requests', 'urgency_reason', "TEXT DEFAULT ''");
  ensureColumn('borrow_requests', 'estimated_hours', 'REAL DEFAULT NULL');
  ensureColumn('borrow_requests', 'pickup_block', "TEXT DEFAULT ''");
  ensureColumn('borrow_requests', 'return_commitment', "TEXT DEFAULT ''");
  ensureColumn('borrow_requests', 'custom_answers', "TEXT DEFAULT '{}'");
}

module.exports = {
  db,
  initSchema,
  dbPath,
};
