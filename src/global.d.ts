interface ElectronApi {
  meta: {
    getDbPath: () => Promise<string>
  }
  tasks: {
    list: () => Promise<unknown[]>
    add: (payload: { id: string; name: string; due: string | null; done: number; created_at: string; completed_at: string | null }) => Promise<unknown>
    updateDone: (payload: { id: string; done: number; completed_at: string | null }) => Promise<unknown>
    updateName: (payload: { id: string; name: string }) => Promise<unknown>
    updateDue: (payload: { id: string; due: string | null }) => Promise<unknown>
    delete: (payload: { id: string }) => Promise<unknown>
  }
  docs: {
    list: () => Promise<unknown[]>
    get: (payload: { id: string }) => Promise<unknown>
    add: (payload: { id: string; title: string; content: string; created_at: string; updated_at: string }) => Promise<unknown>
    update: (payload: { id: string; title?: string; content?: string; updated_at: string }) => Promise<unknown>
    delete: (payload: { id: string }) => Promise<unknown>
  }
  history: {
    push: (payload: { command: string; executed_at: string }) => Promise<unknown>
    list: (payload: { limit: number }) => Promise<unknown[]>
  }
  notes: {
    maxId: () => Promise<unknown>
    listJoin: () => Promise<unknown[]>
    add: (payload: { id: string; content: string; created_at: string }) => Promise<unknown>
    addTag: (payload: { note_id: string; tag: string }) => Promise<unknown>
    delete: (payload: { id: string }) => Promise<unknown>
    deleteTagFromAll: (payload: { tag: string }) => Promise<unknown>
    folderMeta: (payload: { tag: string }) => Promise<unknown[]>
  }
}

declare global {
  interface Window {
    electron: ElectronApi
  }
}

export {}
