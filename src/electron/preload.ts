import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electron', {
  meta: {
    getDbPath: () => ipcRenderer.invoke('meta:getDbPath'),
  },
  tasks: {
    list: () => ipcRenderer.invoke('tasks:list'),
    add: (payload: { id: string; name: string; due: string | null; done: number; created_at: string; completed_at: string | null }) =>
      ipcRenderer.invoke('tasks:add', payload),
    updateDone: (payload: { id: string; done: number; completed_at: string | null }) => ipcRenderer.invoke('tasks:updateDone', payload),
    updateName: (payload: { id: string; name: string }) => ipcRenderer.invoke('tasks:updateName', payload),
    updateDue: (payload: { id: string; due: string | null }) => ipcRenderer.invoke('tasks:updateDue', payload),
    delete: (payload: { id: string }) => ipcRenderer.invoke('tasks:delete', payload),
  },
  docs: {
    list: () => ipcRenderer.invoke('docs:list'),
    get: (payload: { id: string }) => ipcRenderer.invoke('docs:get', payload),
    add: (payload: { id: string; title: string; content: string; created_at: string; updated_at: string }) =>
      ipcRenderer.invoke('docs:add', payload),
    update: (payload: { id: string; title?: string; content?: string; updated_at: string }) => ipcRenderer.invoke('docs:update', payload),
    delete: (payload: { id: string }) => ipcRenderer.invoke('docs:delete', payload),
  },
  history: {
    push: (payload: { command: string; executed_at: string }) => ipcRenderer.invoke('history:push', payload),
    list: (payload: { limit: number }) => ipcRenderer.invoke('history:list', payload),
  },
  notes: {
    maxId: () => ipcRenderer.invoke('notes:maxId'),
    listJoin: () => ipcRenderer.invoke('notes:listJoin'),
    add: (payload: { id: string; content: string; created_at: string }) => ipcRenderer.invoke('notes:add', payload),
    addTag: (payload: { note_id: string; tag: string }) => ipcRenderer.invoke('notes:addTag', payload),
    delete: (payload: { id: string }) => ipcRenderer.invoke('notes:delete', payload),
    deleteTagFromAll: (payload: { tag: string }) => ipcRenderer.invoke('notes:deleteTagFromAll', payload),
    folderMeta: (payload: { tag: string }) => ipcRenderer.invoke('notes:folderMeta', payload),
  },
  clips: {
    capture: () => ipcRenderer.invoke('clips:capture'),
    list: () => ipcRenderer.invoke('clips:list'),
    restore: (payload: { id: number }) => ipcRenderer.invoke('clips:restore', payload),
  },
  fs: {
    ensureDefaults: () => ipcRenderer.invoke('fs:ensureDefaults'),
    listRecent: (payload: { limit?: number }) => ipcRenderer.invoke('fs:listRecent', payload),
    listDir: (payload: { path: string }) => ipcRenderer.invoke('fs:listDir', payload),
    readFile: (payload: { path: string }) => ipcRenderer.invoke('fs:readFile', payload),
    writeFile: (payload: { path: string; content: string }) => ipcRenderer.invoke('fs:writeFile', payload),
    mkdir: (payload: { path: string }) => ipcRenderer.invoke('fs:mkdir', payload),
    rename: (payload: { from: string; to: string }) => ipcRenderer.invoke('fs:rename', payload),
    delete: (payload: { path: string }) => ipcRenderer.invoke('fs:delete', payload),
    move: (payload: { from: string; to: string }) => ipcRenderer.invoke('fs:move', payload),
    copy: (payload: { from: string; to: string }) => ipcRenderer.invoke('fs:copy', payload),
  },
  plugins: {
    list: () => ipcRenderer.invoke('plugins:list'),
    install: (payload: { id: string; name: string; version: string; manifest_json: string }) => ipcRenderer.invoke('plugins:install', payload),
    uninstall: (payload: { id: string }) => ipcRenderer.invoke('plugins:uninstall', payload),
    enable: (payload: { id: string }) => ipcRenderer.invoke('plugins:enable', payload),
    disable: (payload: { id: string }) => ipcRenderer.invoke('plugins:disable', payload),
  },
  users: {
    list: () => ipcRenderer.invoke('users:list'),
    create: (payload: { username: string; password: string; displayName?: string }) => ipcRenderer.invoke('users:create', payload),
  },
  auth: {
    login: (payload: { username: string; password: string }) => ipcRenderer.invoke('auth:login', payload),
    logout: () => ipcRenderer.invoke('auth:logout'),
    currentSession: () => ipcRenderer.invoke('auth:currentSession'),
  },
  calendar: {
    list: () => ipcRenderer.invoke('calendar:list'),
    add: (payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; source: string; color?: string; created_at: string }) =>
      ipcRenderer.invoke('calendar:add', payload),
    update: (payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; color?: string }) =>
      ipcRenderer.invoke('calendar:update', payload),
    delete: (payload: { id: string }) => ipcRenderer.invoke('calendar:delete', payload),
    importIcs: (payload: { content: string }) => ipcRenderer.invoke('calendar:importIcs', payload),
  },
  notifications: {
    summary: () => ipcRenderer.invoke('notifications:summary'),
  },
  browser: {
    bookmarksList: () => ipcRenderer.invoke('browser:bookmarksList'),
    bookmarkAdd: (payload: { id: string; title: string; url: string; created_at: string }) =>
      ipcRenderer.invoke('browser:bookmarkAdd', payload),
    bookmarkDelete: (payload: { id: string }) => ipcRenderer.invoke('browser:bookmarkDelete', payload),
    historyList: (payload: { limit?: number }) => ipcRenderer.invoke('browser:historyList', payload),
    historyAdd: (payload: { url: string; title: string }) => ipcRenderer.invoke('browser:historyAdd', payload),
    historyClear: () => ipcRenderer.invoke('browser:historyClear'),
  },
})

