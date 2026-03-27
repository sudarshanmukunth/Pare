import { contextBridge, ipcRenderer } from 'electron'
type SqlParams = unknown[]

contextBridge.exposeInMainWorld('electron', {
  db: {
    run: (sql: string, params?: SqlParams) => ipcRenderer.invoke('db:run', sql, params),
    get: (sql: string, params?: SqlParams) => ipcRenderer.invoke('db:get', sql, params),
    all: (sql: string, params?: SqlParams) => ipcRenderer.invoke('db:all', sql, params),
  },
  getDbPath: () => ipcRenderer.invoke('db:getPath'),
})

