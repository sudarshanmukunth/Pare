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
})

