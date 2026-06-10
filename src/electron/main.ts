import { app, BrowserWindow, clipboard, ipcMain } from 'electron'
import fs from 'fs'
import path from 'path'
import { randomUUID, scryptSync, timingSafeEqual } from 'crypto'
import nodemailer from 'nodemailer'
import { ImapFlow } from 'imapflow'
import { detectClipKind } from './clipDetect'
import { getDb, getDbPath } from './database'
import { defaultWorkspaceRoot, ensureInsideWorkspace, ensureWorkspace } from './pathGuard'

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string
declare const MAIN_WINDOW_VITE_NAME: string

type ActiveSession = {
  sessionId: string
  userId: string
  profileId: string
  username: string
  displayName: string
  workspaceRoot: string
}

let activeSession: ActiveSession | null = null

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex')
}

function safeName(input: string): string {
  return input.trim().replace(/[^\w.-]/g, '_').slice(0, 64)
}

function parseIcsDate(v: string): string | null {
  const raw = v.trim()
  if (!raw) return null
  const compact = raw.endsWith('Z') ? raw.slice(0, -1) : raw
  if (/^\d{8}T\d{6}$/.test(compact)) {
    const y = compact.slice(0, 4)
    const m = compact.slice(4, 6)
    const d = compact.slice(6, 8)
    const hh = compact.slice(9, 11)
    const mm = compact.slice(11, 13)
    const ss = compact.slice(13, 15)
    return `${y}-${m}-${d}T${hh}:${mm}:${ss}${raw.endsWith('Z') ? 'Z' : ''}`
  }
  if (/^\d{8}$/.test(compact)) {
    const y = compact.slice(0, 4)
    const m = compact.slice(4, 6)
    const d = compact.slice(6, 8)
    return `${y}-${m}-${d}T00:00:00`
  }
  return null
}

function projectRoot(): string {
  const workspace = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  return path.join(workspace, 'pare_terminal')
}

function cleanTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/[^\w.-]/g, '_')
}

function syncTerminalProjection() {
  const root = projectRoot()
  fs.rmSync(root, { recursive: true, force: true })
  fs.mkdirSync(path.join(root, 'notes'), { recursive: true })
  fs.mkdirSync(path.join(root, 'folders'), { recursive: true })
  fs.mkdirSync(path.join(root, 'txtdocs'), { recursive: true })

  const rows = getDb()
    .prepare(
      `SELECT n.id, n.content, n.created_at, t.tag
       FROM notes n
       LEFT JOIN note_tags t ON n.id = t.note_id
       ORDER BY n.id ASC`,
    )
    .all() as Array<{ id: string; content: string; created_at: string; tag: string | null }>

  const byId = new Map<string, { content: string; created_at: string; tags: string[] }>()
  for (const row of rows) {
    const existing = byId.get(row.id)
    if (!existing) {
      byId.set(row.id, { content: row.content, created_at: row.created_at, tags: row.tag ? [row.tag] : [] })
      continue
    }
    if (row.tag) existing.tags.push(row.tag)
  }

  for (const [id, n] of byId) {
    const noteFile = path.join(root, 'notes', `N${String(id).padStart(3, '0')}.md`)
    const body = `# Note N${String(id).padStart(3, '0')}\n\nCreated: ${n.created_at}\nTags: ${n.tags.length ? n.tags.map((t) => `#${t}`).join(', ') : '#inbox'}\n\n${n.content}\n`
    fs.writeFileSync(noteFile, body, 'utf8')

    if (!n.tags.length) {
      const folder = path.join(root, 'folders', 'inbox')
      fs.mkdirSync(folder, { recursive: true })
      fs.writeFileSync(path.join(folder, `N${String(id).padStart(3, '0')}.md`), body, 'utf8')
      continue
    }
    for (const tag of n.tags) {
      const folder = path.join(root, 'folders', cleanTag(tag))
      fs.mkdirSync(folder, { recursive: true })
      fs.writeFileSync(path.join(folder, `N${String(id).padStart(3, '0')}.md`), body, 'utf8')
    }
  }

  const docs = getDb()
    .prepare('SELECT id, title, content, updated_at FROM docs ORDER BY id ASC')
    .all() as Array<{ id: string; title: string; content: string; updated_at: string }>
  for (const d of docs) {
    const header = `# ${d.title}\n\nDoc: ${d.id}\nUpdated: ${d.updated_at}\n\n`
    fs.writeFileSync(path.join(root, 'txtdocs', `${d.id}.txt`), `${header}${d.content}`, 'utf8')
  }
}

function createWindow() {
  const preloadJs = path.join(__dirname, 'preload.js')
  const preloadCjs = path.join(__dirname, 'preload.cjs')
  const preload = fs.existsSync(preloadCjs) ? preloadCjs : preloadJs

  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 800,
    minHeight: 500,
    backgroundColor: '#0d0d0d',
    // Use a system title bar so macOS traffic lights don't overlap
    // the web UI content.
    titleBarStyle: 'default',
    title: 'Pare',
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true,
    },
  })

  // Keep navigation surface tight: no popups and no top-level navigations.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  if (typeof MAIN_WINDOW_VITE_DEV_SERVER_URL !== 'undefined' && MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    win.webContents.openDevTools()
  } else {
    // Plugin-vite builds renderer into a sibling directory; MAIN_WINDOW_VITE_NAME selects which one.
    win.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
  }
}

ipcMain.handle('meta:getDbPath', async () => getDbPath())
ipcMain.handle('meta:getWorkspaceRoot', async () => {
  const root = activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default')
  return ensureWorkspace(root)
})

ipcMain.handle('tasks:list', async () => {
  return getDb()
    .prepare('SELECT id, name, due, done, created_at, completed_at FROM tasks ORDER BY created_at ASC')
    .all()
})
ipcMain.handle(
  'tasks:add',
  async (
    _e,
    payload: { id: string; name: string; due: string | null; done: number; created_at: string; completed_at: string | null },
  ) => {
    const out = getDb()
      .prepare('INSERT INTO tasks (id, name, due, done, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(payload.id, payload.name, payload.due, payload.done, payload.created_at, payload.completed_at)
    return out
  },
)
ipcMain.handle(
  'tasks:updateDone',
  async (_e, payload: { id: string; done: number; completed_at: string | null }) => {
    return getDb().prepare('UPDATE tasks SET done = ?, completed_at = ? WHERE id = ?').run(payload.done, payload.completed_at, payload.id)
  },
)
ipcMain.handle('tasks:updateName', async (_e, payload: { id: string; name: string }) => {
  return getDb().prepare('UPDATE tasks SET name = ? WHERE id = ?').run(payload.name, payload.id)
})
ipcMain.handle('tasks:updateDue', async (_e, payload: { id: string; due: string | null }) => {
  return getDb().prepare('UPDATE tasks SET due = ? WHERE id = ?').run(payload.due, payload.id)
})
ipcMain.handle('tasks:delete', async (_e, payload: { id: string }) => {
  return getDb().prepare('DELETE FROM tasks WHERE id = ?').run(payload.id)
})

ipcMain.handle('docs:list', async () => {
  return getDb().prepare('SELECT id, title, content, created_at, updated_at FROM docs ORDER BY updated_at DESC').all()
})
ipcMain.handle('docs:get', async (_e, payload: { id: string }) => {
  return getDb().prepare('SELECT id, title, content, created_at, updated_at FROM docs WHERE id = ?').get(payload.id)
})
ipcMain.handle(
  'docs:add',
  async (_e, payload: { id: string; title: string; content: string; created_at: string; updated_at: string }) => {
    const out = getDb()
      .prepare('INSERT INTO docs (id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(payload.id, payload.title, payload.content, payload.created_at, payload.updated_at)
    syncTerminalProjection()
    return out
  },
)
ipcMain.handle(
  'docs:update',
  async (_e, payload: { id: string; title?: string; content?: string; updated_at: string }) => {
    if (payload.title !== undefined && payload.content !== undefined) {
      const out = getDb()
        .prepare('UPDATE docs SET title = ?, content = ?, updated_at = ? WHERE id = ?')
        .run(payload.title, payload.content, payload.updated_at, payload.id)
      syncTerminalProjection()
      return out
    }
    if (payload.title !== undefined) {
      const out = getDb().prepare('UPDATE docs SET title = ?, updated_at = ? WHERE id = ?').run(payload.title, payload.updated_at, payload.id)
      syncTerminalProjection()
      return out
    }
    if (payload.content !== undefined) {
      const out = getDb().prepare('UPDATE docs SET content = ?, updated_at = ? WHERE id = ?').run(payload.content, payload.updated_at, payload.id)
      syncTerminalProjection()
      return out
    }
    const out = getDb().prepare('UPDATE docs SET updated_at = ? WHERE id = ?').run(payload.updated_at, payload.id)
    syncTerminalProjection()
    return out
  },
)
ipcMain.handle('docs:delete', async (_e, payload: { id: string }) => {
  const out = getDb().prepare('DELETE FROM docs WHERE id = ?').run(payload.id)
  syncTerminalProjection()
  return out
})

ipcMain.handle('history:push', async (_e, payload: { command: string; executed_at: string }) => {
  return getDb().prepare('INSERT INTO command_history (command, executed_at) VALUES (?, ?)').run(payload.command, payload.executed_at)
})
ipcMain.handle('history:list', async (_e, payload: { limit: number }) => {
  return getDb().prepare('SELECT command FROM command_history ORDER BY executed_at DESC LIMIT ?').all(payload.limit)
})

ipcMain.handle('notes:maxId', async () => {
  return getDb().prepare('SELECT COALESCE(MAX(CAST(id AS INTEGER)), 0) AS m FROM notes').get()
})
ipcMain.handle('notes:listJoin', async () => {
  return getDb()
    .prepare(
      `SELECT n.id, n.content, n.created_at, t.tag
       FROM notes n
       LEFT JOIN note_tags t ON n.id = t.note_id
       ORDER BY n.created_at ASC`,
    )
    .all()
})
ipcMain.handle('notes:add', async (_e, payload: { id: string; content: string; created_at: string }) => {
  const out = getDb().prepare('INSERT INTO notes (id, content, created_at) VALUES (?, ?, ?)').run(payload.id, payload.content, payload.created_at)
  syncTerminalProjection()
  return out
})
ipcMain.handle('notes:addTag', async (_e, payload: { note_id: string; tag: string }) => {
  const out = getDb().prepare('INSERT INTO note_tags (note_id, tag) VALUES (?, ?)').run(payload.note_id, payload.tag)
  syncTerminalProjection()
  return out
})
ipcMain.handle('notes:delete', async (_e, payload: { id: string }) => {
  const out = getDb().prepare('DELETE FROM notes WHERE id = ?').run(payload.id)
  syncTerminalProjection()
  return out
})
ipcMain.handle('notes:deleteTagFromAll', async (_e, payload: { tag: string }) => {
  const out = getDb().prepare('DELETE FROM note_tags WHERE tag = ?').run(payload.tag)
  syncTerminalProjection()
  return out
})
ipcMain.handle('notes:folderMeta', async (_e, payload: { tag: string }) => {
  return getDb()
    .prepare(
      `SELECT note_id, COUNT(*) AS tagCount
       FROM note_tags
       WHERE tag = ?
       GROUP BY note_id`,
    )
    .all(payload.tag)
})

ipcMain.handle('clips:capture', async () => {
  const text = clipboard.readText()
  const trimmed = text.trim()
  if (!trimmed) {
    return { ok: false as const, error: 'clipboard is empty' }
  }

  const kind = detectClipKind(text)
  const db = getDb()
  const row = db.prepare('SELECT COALESCE(MAX(CAST(id AS INTEGER)), 0) AS m FROM notes').get() as { m: number }
  const nextNum = Number(row.m) + 1
  const noteId = String(nextNum).padStart(3, '0')
  const createdIso = new Date().toISOString()

  db.prepare('INSERT INTO notes (id, content, created_at) VALUES (?, ?, ?)').run(noteId, text, createdIso)
  db.prepare('INSERT INTO note_tags (note_id, tag) VALUES (?, ?)').run(noteId, 'clip')
  db.prepare('INSERT INTO note_tags (note_id, tag) VALUES (?, ?)').run(noteId, kind)

  const ins = db
    .prepare('INSERT INTO clips (note_id, content, kind, created_at) VALUES (?, ?, ?, ?)')
    .run(noteId, text, kind, createdIso)
  const clipId = Number(ins.lastInsertRowid)

  syncTerminalProjection()
  return { ok: true as const, clipId, noteId, kind }
})

ipcMain.handle('clips:list', async () => {
  return getDb()
    .prepare('SELECT id, kind, content, created_at FROM clips ORDER BY id DESC LIMIT 20')
    .all()
})

ipcMain.handle('clips:restore', async (_e, payload: { id: number }) => {
  const row = getDb().prepare('SELECT content FROM clips WHERE id = ?').get(payload.id) as { content: string } | undefined
  if (!row) {
    return { ok: false as const, error: 'clip not found' }
  }
  clipboard.writeText(row.content)
  return { ok: true as const }
})

const DEFAULT_WORKSPACE_FOLDERS = ['Documents', 'Downloads'] as const

function workspaceRootForSession(): string {
  return ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
}

function ensureDefaultWorkspaceFolders(root: string) {
  for (const name of DEFAULT_WORKSPACE_FOLDERS) {
    fs.mkdirSync(path.join(root, name), { recursive: true })
  }
}

type FsEntry = { name: string; path: string; isDirectory: boolean; size: number; mtime: string }

function walkWorkspaceFiles(root: string, dir: string, out: FsEntry[], depth = 0) {
  if (depth > 12) return
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    if (e.name === '.pare_trash') continue
    const full = path.join(dir, e.name)
    const rel = path.relative(root, full).split(path.sep).join('/')
    let st: fs.Stats
    try {
      st = fs.statSync(full)
    } catch {
      continue
    }
    if (e.isDirectory()) {
      walkWorkspaceFiles(root, full, out, depth + 1)
    } else {
      out.push({ name: e.name, path: rel, isDirectory: false, size: st.size, mtime: st.mtime.toISOString() })
    }
  }
}

ipcMain.handle('fs:ensureDefaults', async () => {
  const root = workspaceRootForSession()
  ensureDefaultWorkspaceFolders(root)
  return { ok: true as const }
})

ipcMain.handle('fs:listRecent', async (_e, payload: { limit?: number }) => {
  const root = workspaceRootForSession()
  const limit = Math.min(Math.max(payload.limit ?? 50, 1), 200)
  const files: FsEntry[] = []
  walkWorkspaceFiles(root, root, files)
  files.sort((a, b) => b.mtime.localeCompare(a.mtime))
  return files.slice(0, limit)
})

ipcMain.handle('fs:listDir', async (_e, payload: { path: string }) => {
  const root = workspaceRootForSession()
  if (!payload.path) ensureDefaultWorkspaceFolders(root)
  const target = ensureInsideWorkspace(root, payload.path)
  const entries = fs.readdirSync(target, { withFileTypes: true }).map((e) => {
    const full = path.join(target, e.name)
    const st = fs.statSync(full)
    return {
      name: e.name,
      path: path.relative(root, full).split(path.sep).join('/'),
      isDirectory: e.isDirectory(),
      size: st.size,
      mtime: st.mtime.toISOString(),
    }
  })
  return entries.sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name))
})

ipcMain.handle('fs:readFile', async (_e, payload: { path: string }) => {
  const root = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  const target = ensureInsideWorkspace(root, payload.path)
  return fs.readFileSync(target, 'utf8')
})

ipcMain.handle('fs:writeFile', async (_e, payload: { path: string; content: string }) => {
  const root = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  const target = ensureInsideWorkspace(root, payload.path)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, payload.content, 'utf8')
  return { ok: true as const }
})

ipcMain.handle('fs:mkdir', async (_e, payload: { path: string }) => {
  const root = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  const target = ensureInsideWorkspace(root, payload.path)
  fs.mkdirSync(target, { recursive: true })
  return { ok: true as const }
})

ipcMain.handle('fs:rename', async (_e, payload: { from: string; to: string }) => {
  const root = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  const from = ensureInsideWorkspace(root, payload.from)
  const to = ensureInsideWorkspace(root, payload.to)
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.renameSync(from, to)
  return { ok: true as const }
})

ipcMain.handle('fs:delete', async (_e, payload: { path: string }) => {
  const root = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  const target = ensureInsideWorkspace(root, payload.path)
  fs.rmSync(target, { recursive: true, force: true })
  return { ok: true as const }
})

ipcMain.handle('fs:move', async (_e, payload: { from: string; to: string }) => {
  const root = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  const from = ensureInsideWorkspace(root, payload.from)
  const to = ensureInsideWorkspace(root, payload.to)
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.renameSync(from, to)
  return { ok: true as const }
})

ipcMain.handle('fs:copy', async (_e, payload: { from: string; to: string }) => {
  const root = ensureWorkspace(activeSession?.workspaceRoot ?? defaultWorkspaceRoot('default'))
  const from = ensureInsideWorkspace(root, payload.from)
  const to = ensureInsideWorkspace(root, payload.to)
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.cpSync(from, to, { recursive: true })
  return { ok: true as const }
})

ipcMain.handle('plugins:list', async () => {
  return getDb().prepare('SELECT id, name, version, status, manifest_json, installed_at FROM plugins ORDER BY installed_at DESC').all()
})

ipcMain.handle(
  'plugins:install',
  async (_e, payload: { id: string; name: string; version: string; manifest_json: string }) => {
    const installedAt = new Date().toISOString()
    getDb()
      .prepare(
        `INSERT INTO plugins (id, name, version, status, manifest_json, installed_at)
         VALUES (?, ?, ?, 'enabled', ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name,
           version=excluded.version,
           status='enabled',
           manifest_json=excluded.manifest_json`,
      )
      .run(payload.id, payload.name, payload.version, payload.manifest_json, installedAt)
    return { ok: true as const }
  },
)

ipcMain.handle('plugins:uninstall', async (_e, payload: { id: string }) => {
  getDb().prepare('DELETE FROM plugins WHERE id = ?').run(payload.id)
  return { ok: true as const }
})
ipcMain.handle('plugins:enable', async (_e, payload: { id: string }) => {
  getDb().prepare("UPDATE plugins SET status = 'enabled' WHERE id = ?").run(payload.id)
  return { ok: true as const }
})
ipcMain.handle('plugins:disable', async (_e, payload: { id: string }) => {
  getDb().prepare("UPDATE plugins SET status = 'disabled' WHERE id = ?").run(payload.id)
  return { ok: true as const }
})

ipcMain.handle('users:list', async () => {
  return getDb().prepare('SELECT id, username, created_at FROM users ORDER BY created_at ASC').all()
})

ipcMain.handle('users:create', async (_e, payload: { username: string; password: string; displayName?: string }) => {
  const username = safeName(payload.username).toLowerCase()
  const displayName = payload.displayName?.trim() || username
  if (!username) return { ok: false as const, error: 'invalid username' }
  if (payload.password.length < 6) return { ok: false as const, error: 'password too short' }
  const existing = getDb().prepare('SELECT id FROM users WHERE username = ?').get(username) as { id: string } | undefined
  if (existing) return { ok: false as const, error: 'username already exists' }

  const userId = `U${randomUUID().slice(0, 8)}`
  const profileId = `P${randomUUID().slice(0, 8)}`
  const salt = randomUUID().replace(/-/g, '')
  const hash = hashPassword(payload.password, salt)
  const createdAt = new Date().toISOString()
  const workspaceRoot = ensureWorkspace(defaultWorkspaceRoot(profileId))
  const db = getDb()
  db.prepare('INSERT INTO users (id, username, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    username,
    hash,
    salt,
    createdAt,
  )
  db.prepare('INSERT INTO profiles (id, user_id, display_name, workspace_root, created_at) VALUES (?, ?, ?, ?, ?)').run(
    profileId,
    userId,
    displayName,
    workspaceRoot,
    createdAt,
  )
  return { ok: true as const, userId, profileId }
})

ipcMain.handle('auth:login', async (_e, payload: { username: string; password: string }) => {
  const username = safeName(payload.username).toLowerCase()
  const user = getDb()
    .prepare('SELECT id, username, password_hash, salt FROM users WHERE username = ?')
    .get(username) as { id: string; username: string; password_hash: string; salt: string } | undefined
  if (!user) return { ok: false as const, error: 'invalid credentials' }
  const candidate = hashPassword(payload.password, user.salt)
  const a = Buffer.from(candidate, 'hex')
  const b = Buffer.from(user.password_hash, 'hex')
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false as const, error: 'invalid credentials' }

  const profile = getDb()
    .prepare('SELECT id, display_name, workspace_root FROM profiles WHERE user_id = ? ORDER BY created_at ASC LIMIT 1')
    .get(user.id) as { id: string; display_name: string; workspace_root: string } | undefined
  if (!profile) return { ok: false as const, error: 'no profile found' }

  const sessionId = `S${randomUUID().slice(0, 8)}`
  const createdAt = new Date().toISOString()
  ensureWorkspace(profile.workspace_root)
  getDb()
    .prepare('INSERT INTO user_sessions (id, user_id, profile_id, created_at) VALUES (?, ?, ?, ?)')
    .run(sessionId, user.id, profile.id, createdAt)

  activeSession = {
    sessionId,
    userId: user.id,
    profileId: profile.id,
    username: user.username,
    displayName: profile.display_name,
    workspaceRoot: profile.workspace_root,
  }
  syncTerminalProjection()
  return { ok: true as const, session: activeSession }
})

ipcMain.handle('auth:logout', async () => {
  if (activeSession) {
    getDb()
      .prepare('UPDATE user_sessions SET revoked_at = ? WHERE id = ?')
      .run(new Date().toISOString(), activeSession.sessionId)
    activeSession = null
  }
  return { ok: true as const }
})

ipcMain.handle('auth:currentSession', async () => {
  return activeSession
})

ipcMain.handle('calendar:list', async () => {
  return getDb()
    .prepare('SELECT id, title, description, starts_at, ends_at, source, color, created_at FROM calendar_events ORDER BY starts_at ASC')
    .all()
})
ipcMain.handle(
  'calendar:add',
  async (_e, payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; source: string; color?: string; created_at: string }) => {
    const color = payload.color?.trim() || 'amber'
    return getDb()
      .prepare(
        'INSERT INTO calendar_events (id, title, description, starts_at, ends_at, source, color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(payload.id, payload.title, payload.description, payload.starts_at, payload.ends_at, payload.source, color, payload.created_at)
  },
)
ipcMain.handle(
  'calendar:update',
  async (_e, payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; color?: string }) => {
    const color = payload.color?.trim() || 'amber'
    return getDb()
      .prepare(
        'UPDATE calendar_events SET title = ?, description = ?, starts_at = ?, ends_at = ?, color = ? WHERE id = ?',
      )
      .run(payload.title, payload.description, payload.starts_at, payload.ends_at, color, payload.id)
  },
)
ipcMain.handle('calendar:delete', async (_e, payload: { id: string }) => {
  return getDb().prepare('DELETE FROM calendar_events WHERE id = ?').run(payload.id)
})
ipcMain.handle('calendar:importIcs', async (_e, payload: { content: string }) => {
  const lines = payload.content.split(/\r?\n/)
  const events: Array<{ title: string; description: string; starts_at: string; ends_at: string | null }> = []
  let cur: { title: string; description: string; starts_at: string; ends_at: string | null } | null = null
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      cur = { title: 'Untitled Event', description: '', starts_at: '', ends_at: null }
      continue
    }
    if (line === 'END:VEVENT') {
      if (cur && cur.starts_at) events.push(cur)
      cur = null
      continue
    }
    if (!cur) continue
    if (line.startsWith('SUMMARY:')) cur.title = line.slice('SUMMARY:'.length).trim() || 'Untitled Event'
    else if (line.startsWith('DESCRIPTION:')) cur.description = line.slice('DESCRIPTION:'.length).trim()
    else if (line.startsWith('DTSTART')) {
      const val = line.includes(':') ? line.split(':').slice(1).join(':') : ''
      const parsed = parseIcsDate(val)
      if (parsed) cur.starts_at = parsed
    } else if (line.startsWith('DTEND')) {
      const val = line.includes(':') ? line.split(':').slice(1).join(':') : ''
      const parsed = parseIcsDate(val)
      if (parsed) cur.ends_at = parsed
    }
  }
  const now = new Date().toISOString()
  const stmt = getDb().prepare(
    'INSERT INTO calendar_events (id, title, description, starts_at, ends_at, source, color, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
  for (const ev of events) {
    const id = `EV${randomUUID().slice(0, 8)}`
    stmt.run(id, ev.title, ev.description, ev.starts_at, ev.ends_at, 'ics', 'blue', now)
  }
  return { imported: events.length }
})

ipcMain.handle('mail:accountsList', async () => {
  return getDb().prepare('SELECT id, label, address, incoming_host, incoming_port, outgoing_host, outgoing_port, created_at FROM mail_accounts ORDER BY created_at ASC').all()
})
ipcMain.handle(
  'mail:accountsAdd',
  async (_e, payload: { id: string; label: string; address: string; incoming_host: string | null; incoming_port: number | null; outgoing_host: string | null; outgoing_port: number | null; created_at: string; imap_user?: string | null; imap_pass?: string | null; smtp_user?: string | null; smtp_pass?: string | null }) => {
    const out = getDb()
      .prepare(
        'INSERT INTO mail_accounts (id, label, address, incoming_host, incoming_port, outgoing_host, outgoing_port, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        payload.id,
        payload.label,
        payload.address,
        payload.incoming_host,
        payload.incoming_port,
        payload.outgoing_host,
        payload.outgoing_port,
        payload.created_at,
      )
    getDb()
      .prepare(
        `INSERT INTO mail_account_secrets (account_id, imap_user, imap_pass, smtp_user, smtp_pass)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(account_id) DO UPDATE SET
           imap_user=excluded.imap_user,
           imap_pass=excluded.imap_pass,
           smtp_user=excluded.smtp_user,
           smtp_pass=excluded.smtp_pass`,
      )
      .run(payload.id, payload.imap_user ?? null, payload.imap_pass ?? null, payload.smtp_user ?? null, payload.smtp_pass ?? null)
    return out
  },
)
ipcMain.handle('mail:accountsDelete', async (_e, payload: { id: string }) => {
  return getDb().prepare('DELETE FROM mail_accounts WHERE id = ?').run(payload.id)
})
ipcMain.handle('mail:messagesList', async (_e, payload: { account_id: string }) => {
  return getDb()
    .prepare(
      'SELECT id, account_id, direction, from_addr, to_addr, subject, body, unread, sent_at FROM mail_messages WHERE account_id = ? ORDER BY sent_at DESC',
    )
    .all(payload.account_id)
})
ipcMain.handle(
  'mail:send',
  async (_e, payload: { id: string; account_id: string; to_addr: string; subject: string; body: string; sent_at: string }) => {
    const acct = getDb()
      .prepare('SELECT address, outgoing_host, outgoing_port FROM mail_accounts WHERE id = ?')
      .get(payload.account_id) as { address: string; outgoing_host: string | null; outgoing_port: number | null } | undefined
    if (!acct) return { ok: false as const, error: 'account not found' }
    const sec = getDb()
      .prepare('SELECT smtp_user, smtp_pass FROM mail_account_secrets WHERE account_id = ?')
      .get(payload.account_id) as { smtp_user: string | null; smtp_pass: string | null } | undefined
    if (!acct.outgoing_host || !acct.outgoing_port || !sec?.smtp_user || !sec.smtp_pass) {
      return { ok: false as const, error: 'missing SMTP config for account' }
    }
    try {
      const transporter = nodemailer.createTransport({
        host: acct.outgoing_host,
        port: Number(acct.outgoing_port),
        secure: Number(acct.outgoing_port) === 465,
        auth: { user: sec.smtp_user, pass: sec.smtp_pass },
      })
      await transporter.sendMail({
        from: acct.address,
        to: payload.to_addr,
        subject: payload.subject,
        text: payload.body,
      })
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'smtp send failed' }
    }
    getDb()
      .prepare(
        'INSERT INTO mail_messages (id, account_id, direction, external_id, from_addr, to_addr, subject, body, unread, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(payload.id, payload.account_id, 'sent', null, acct.address, payload.to_addr, payload.subject, payload.body, 0, payload.sent_at)
    return { ok: true as const }
  },
)
ipcMain.handle('mail:simulateReceive', async (_e, payload: { account_id: string }) => {
  const acct = getDb()
    .prepare('SELECT address FROM mail_accounts WHERE id = ?')
    .get(payload.account_id) as { address: string } | undefined
  if (!acct) return { ok: false as const, error: 'account not found' }
  const id = `M${randomUUID().slice(0, 8)}`
  const now = new Date().toISOString()
  getDb()
    .prepare(
      'INSERT INTO mail_messages (id, account_id, direction, external_id, from_addr, to_addr, subject, body, unread, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run(id, payload.account_id, 'inbox', null, 'alerts@pare.local', acct.address, 'New message', 'This is a simulated inbound email.', 1, now)
  return { ok: true as const }
})
ipcMain.handle('mail:syncAccount', async (_e, payload: { account_id: string }) => {
  const acct = getDb()
    .prepare('SELECT address, incoming_host, incoming_port FROM mail_accounts WHERE id = ?')
    .get(payload.account_id) as { address: string; incoming_host: string | null; incoming_port: number | null } | undefined
  const sec = getDb()
    .prepare('SELECT imap_user, imap_pass FROM mail_account_secrets WHERE account_id = ?')
    .get(payload.account_id) as { imap_user: string | null; imap_pass: string | null } | undefined
  if (!acct || !acct.incoming_host || !acct.incoming_port || !sec?.imap_user || !sec.imap_pass) {
    return { ok: false as const, error: 'missing IMAP config for account' }
  }
  const client = new ImapFlow({
    host: acct.incoming_host,
    port: Number(acct.incoming_port),
    secure: Number(acct.incoming_port) === 993,
    auth: { user: sec.imap_user, pass: sec.imap_pass },
  })
  try {
    await client.connect()
    const mailbox = await client.mailboxOpen('INBOX')
    const total = mailbox && typeof mailbox === 'object' ? Number(mailbox.exists ?? 0) : 0
    const start = Math.max(1, total - 20)
    const stmt = getDb().prepare(
      `INSERT OR IGNORE INTO mail_messages
       (id, account_id, direction, external_id, from_addr, to_addr, subject, body, unread, sent_at)
       VALUES (?, ?, 'inbox', ?, ?, ?, ?, ?, ?, ?)`,
    )
    let imported = 0
    for await (const msg of client.fetch(`${start}:*`, { envelope: true, source: true, flags: true })) {
      const externalId = msg.envelope?.messageId || `uid-${msg.uid}`
      const from = msg.envelope?.from?.[0]?.address || 'unknown@sender'
      const to = msg.envelope?.to?.[0]?.address || acct.address
      const subject = msg.envelope?.subject || '(no subject)'
      const sourceUnknown: unknown = msg.source as unknown
      const body =
        typeof sourceUnknown === 'string'
          ? sourceUnknown.slice(0, 20000)
          : Buffer.isBuffer(sourceUnknown)
            ? sourceUnknown.toString('utf8', 0, 20000)
            : 'message body unavailable'
      const unread = msg.flags?.has('\\Seen') ? 0 : 1
      const sentAt = (msg.envelope?.date || new Date()).toISOString()
      const out = stmt.run(`M${randomUUID().slice(0, 8)}`, payload.account_id, externalId, from, to, subject, body, unread, sentAt)
      if (Number(out.changes) > 0) imported += 1
    }
    await client.logout()
    return { ok: true as const, imported }
  } catch (e) {
    try {
      await client.logout()
    } catch {
      // ignore
    }
    return { ok: false as const, error: e instanceof Error ? e.message : 'imap sync failed' }
  }
})
ipcMain.handle('mail:markRead', async (_e, payload: { id: string }) => {
  return getDb().prepare('UPDATE mail_messages SET unread = 0 WHERE id = ?').run(payload.id)
})

ipcMain.handle('notifications:summary', async () => {
  const events = getDb()
    .prepare("SELECT COUNT(*) AS c FROM calendar_events WHERE starts_at >= datetime('now') AND starts_at <= datetime('now', '+24 hours')")
    .get() as { c: number }
  return { upcomingEvents: Number(events.c) }
})

ipcMain.handle('browser:bookmarksList', async () => {
  return getDb()
    .prepare('SELECT id, title, url, created_at FROM browser_bookmarks ORDER BY created_at DESC')
    .all()
})

ipcMain.handle(
  'browser:bookmarkAdd',
  async (_e, payload: { id: string; title: string; url: string; created_at: string }) => {
    getDb()
      .prepare('INSERT OR REPLACE INTO browser_bookmarks (id, title, url, created_at) VALUES (?, ?, ?, ?)')
      .run(payload.id, payload.title, payload.url, payload.created_at)
    return { ok: true as const }
  },
)

ipcMain.handle('browser:bookmarkDelete', async (_e, payload: { id: string }) => {
  getDb().prepare('DELETE FROM browser_bookmarks WHERE id = ?').run(payload.id)
  return { ok: true as const }
})

ipcMain.handle('browser:historyList', async (_e, payload: { limit?: number }) => {
  const limit = Math.min(Math.max(payload.limit ?? 100, 1), 500)
  return getDb()
    .prepare('SELECT id, url, title, visited_at FROM browser_history ORDER BY visited_at DESC LIMIT ?')
    .all(limit)
})

ipcMain.handle('browser:historyAdd', async (_e, payload: { url: string; title: string }) => {
  getDb()
    .prepare('INSERT INTO browser_history (url, title, visited_at) VALUES (?, ?, ?)')
    .run(payload.url, payload.title, new Date().toISOString())
  return { ok: true as const }
})

ipcMain.handle('browser:historyClear', async () => {
  getDb().prepare('DELETE FROM browser_history').run()
  return { ok: true as const }
})

app.whenReady().then(createWindow)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

