interface ElectronApi {
  meta: {
    getDbPath: () => Promise<string>
    getWorkspaceRoot: () => Promise<string>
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
  clips: {
    capture: () => Promise<
      | { ok: true; clipId: number; noteId: string; kind: string }
      | { ok: false; error: string }
    >
    list: () => Promise<Array<{ id: number; kind: string; content: string; created_at: string }>>
    restore: (payload: { id: number }) => Promise<{ ok: true } | { ok: false; error: string }>
  }
  fs: {
    ensureDefaults: () => Promise<{ ok: true }>
    listRecent: (payload: { limit?: number }) => Promise<Array<{ name: string; path: string; isDirectory: boolean; size: number; mtime: string }>>
    listDir: (payload: { path: string }) => Promise<Array<{ name: string; path: string; isDirectory: boolean; size: number; mtime: string }>>
    readFile: (payload: { path: string }) => Promise<string>
    writeFile: (payload: { path: string; content: string }) => Promise<{ ok: true }>
    mkdir: (payload: { path: string }) => Promise<{ ok: true }>
    rename: (payload: { from: string; to: string }) => Promise<{ ok: true }>
    delete: (payload: { path: string }) => Promise<{ ok: true }>
    move: (payload: { from: string; to: string }) => Promise<{ ok: true }>
    copy: (payload: { from: string; to: string }) => Promise<{ ok: true }>
  }
  plugins: {
    list: () => Promise<Array<{ id: string; name: string; version: string; status: string; manifest_json: string; installed_at: string }>>
    install: (payload: { id: string; name: string; version: string; manifest_json: string }) => Promise<{ ok: true }>
    uninstall: (payload: { id: string }) => Promise<{ ok: true }>
    enable: (payload: { id: string }) => Promise<{ ok: true }>
    disable: (payload: { id: string }) => Promise<{ ok: true }>
  }
  users: {
    list: () => Promise<Array<{ id: string; username: string; created_at: string }>>
    create: (payload: { username: string; password: string; displayName?: string }) => Promise<{ ok: true; userId: string; profileId: string } | { ok: false; error: string }>
  }
  auth: {
    login: (payload: { username: string; password: string }) => Promise<{ ok: true; session: { sessionId: string; userId: string; profileId: string; username: string; displayName: string; workspaceRoot: string } } | { ok: false; error: string }>
    logout: () => Promise<{ ok: true }>
    currentSession: () => Promise<{ sessionId: string; userId: string; profileId: string; username: string; displayName: string; workspaceRoot: string } | null>
  }
  calendar: {
    list: () => Promise<Array<{ id: string; title: string; description: string; starts_at: string; ends_at: string | null; source: string; color: string; created_at: string }>>
    add: (payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; source: string; color?: string; created_at: string }) => Promise<unknown>
    update: (payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; color?: string }) => Promise<unknown>
    delete: (payload: { id: string }) => Promise<unknown>
    importIcs: (payload: { content: string }) => Promise<{ imported: number }>
  }
  notifications: {
    summary: () => Promise<{ upcomingEvents: number }>
  }
  browser: {
    bookmarksList: () => Promise<Array<{ id: string; title: string; url: string; created_at: string }>>
    bookmarkAdd: (payload: { id: string; title: string; url: string; created_at: string }) => Promise<{ ok: true }>
    bookmarkDelete: (payload: { id: string }) => Promise<{ ok: true }>
    historyList: (payload: { limit?: number }) => Promise<Array<{ id: number; url: string; title: string; visited_at: string }>>
    historyAdd: (payload: { url: string; title: string }) => Promise<{ ok: true }>
    historyClear: () => Promise<{ ok: true }>
  }
}

declare global {
  interface Window {
    electron: ElectronApi
  }
}

export {}
