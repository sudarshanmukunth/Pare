import Database from 'better-sqlite3'
import { app } from 'electron'
import path from 'path'
import fs from 'fs'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    const dbDir = path.join(app.getPath('userData'), 'pare')
    fs.mkdirSync(dbDir, { recursive: true })
    const dbPath = path.join(dbDir, 'pare.db')
    const markerPath = path.join(dbDir, 'db-initialized.txt')

    // Dev migration: start with a clean SQLite DB on first launch.
    // We intentionally do not read any legacy localStorage state.
    if (!fs.existsSync(markerPath)) {
      try {
        if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath)
      } catch {
        // If deletion fails, we'll still attempt to open the DB.
      }
      try {
        fs.writeFileSync(markerPath, '1', { encoding: 'utf8' })
      } catch {
        // ignore marker write errors
      }
    }

    db = new Database(dbPath)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    migrate(db)
  }
  return db
}

export function getDbPath(): string {
  return path.join(app.getPath('userData'), 'pare', 'pare.db')
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      due TEXT,
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS note_tags (
      note_id TEXT NOT NULL,
      tag TEXT NOT NULL,
      PRIMARY KEY (note_id, tag),
      FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS docs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS command_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      command TEXT NOT NULL,
      executed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)
}

