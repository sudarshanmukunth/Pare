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
    },
  })

  if (typeof MAIN_WINDOW_VITE_DEV_SERVER_URL !== 'undefined' && MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
    win.webContents.openDevTools()
  } else {
    // Plugin-vite builds renderer into a sibling directory; MAIN_WINDOW_VITE_NAME selects which one.
    win.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`))
  }
}

ipcMain.handle('db:run', async (_e, sql: string, params: unknown[] = []) => {
  return getDb().prepare(sql).run(...params)
})

ipcMain.handle('db:get', async (_e, sql: string, params: unknown[] = []) => {
  return getDb().prepare(sql).get(...params)
})

ipcMain.handle('db:all', async (_e, sql: string, params: unknown[] = []) => {
  return getDb().prepare(sql).all(...params)
})

ipcMain.handle('db:getPath', async () => {
  return getDbPath()
})

app.whenReady().then(createWindow)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

