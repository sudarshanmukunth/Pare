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

    CREATE TABLE IF NOT EXISTS clips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_id TEXT NOT NULL,
      content TEXT NOT NULL,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS plugins (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      version TEXT NOT NULL,
      status TEXT NOT NULL,
      manifest_json TEXT NOT NULL,
      installed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      workspace_root TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      profile_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      revoked_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      color TEXT NOT NULL DEFAULT 'amber',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS browser_bookmarks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS browser_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      visited_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mail_accounts (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      address TEXT NOT NULL,
      incoming_host TEXT,
      incoming_port INTEGER,
      outgoing_host TEXT,
      outgoing_port INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mail_messages (
      id TEXT PRIMARY KEY,
      account_id TEXT NOT NULL,
      direction TEXT NOT NULL,
      external_id TEXT,
      from_addr TEXT NOT NULL,
      to_addr TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      unread INTEGER NOT NULL DEFAULT 1,
      sent_at TEXT NOT NULL,
      FOREIGN KEY (account_id) REFERENCES mail_accounts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mail_account_secrets (
      account_id TEXT PRIMARY KEY,
      imap_user TEXT,
      imap_pass TEXT,
      smtp_user TEXT,
      smtp_pass TEXT,
      FOREIGN KEY (account_id) REFERENCES mail_accounts(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_clips_created ON clips(created_at);
    CREATE INDEX IF NOT EXISTS idx_plugins_status ON plugins(status);
    CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE INDEX IF NOT EXISTS idx_profiles_user ON profiles(user_id);
    CREATE INDEX IF NOT EXISTS idx_events_start ON calendar_events(starts_at);
    CREATE INDEX IF NOT EXISTS idx_browser_history_visited ON browser_history(visited_at);
    CREATE INDEX IF NOT EXISTS idx_mail_messages_account ON mail_messages(account_id, sent_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_mail_external_unique ON mail_messages(account_id, external_id);
  `)
  try {
    db.exec(`ALTER TABLE calendar_events ADD COLUMN color TEXT NOT NULL DEFAULT 'amber'`)
  } catch {
    // column already exists
  }
}

