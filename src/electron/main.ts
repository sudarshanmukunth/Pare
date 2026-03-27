import { app, BrowserWindow, ipcMain } from 'electron'
import fs from 'fs'
import path from 'path'
import { getDb, getDbPath } from './database'

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string
declare const MAIN_WINDOW_VITE_NAME: string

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
      sandbox: true,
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
    return getDb()
      .prepare('INSERT INTO tasks (id, name, due, done, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(payload.id, payload.name, payload.due, payload.done, payload.created_at, payload.completed_at)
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
    return getDb()
      .prepare('INSERT INTO docs (id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(payload.id, payload.title, payload.content, payload.created_at, payload.updated_at)
  },
)
ipcMain.handle(
  'docs:update',
  async (_e, payload: { id: string; title?: string; content?: string; updated_at: string }) => {
    if (payload.title !== undefined && payload.content !== undefined) {
      return getDb()
        .prepare('UPDATE docs SET title = ?, content = ?, updated_at = ? WHERE id = ?')
        .run(payload.title, payload.content, payload.updated_at, payload.id)
    }
    if (payload.title !== undefined) {
      return getDb().prepare('UPDATE docs SET title = ?, updated_at = ? WHERE id = ?').run(payload.title, payload.updated_at, payload.id)
    }
    if (payload.content !== undefined) {
      return getDb().prepare('UPDATE docs SET content = ?, updated_at = ? WHERE id = ?').run(payload.content, payload.updated_at, payload.id)
    }
    return getDb().prepare('UPDATE docs SET updated_at = ? WHERE id = ?').run(payload.updated_at, payload.id)
  },
)
ipcMain.handle('docs:delete', async (_e, payload: { id: string }) => {
  return getDb().prepare('DELETE FROM docs WHERE id = ?').run(payload.id)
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
  return getDb().prepare('INSERT INTO notes (id, content, created_at) VALUES (?, ?, ?)').run(payload.id, payload.content, payload.created_at)
})
ipcMain.handle('notes:addTag', async (_e, payload: { note_id: string; tag: string }) => {
  return getDb().prepare('INSERT INTO note_tags (note_id, tag) VALUES (?, ?)').run(payload.note_id, payload.tag)
})
ipcMain.handle('notes:delete', async (_e, payload: { id: string }) => {
  return getDb().prepare('DELETE FROM notes WHERE id = ?').run(payload.id)
})
ipcMain.handle('notes:deleteTagFromAll', async (_e, payload: { tag: string }) => {
  return getDb().prepare('DELETE FROM note_tags WHERE tag = ?').run(payload.tag)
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

app.whenReady().then(createWindow)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

