const { electron } = window

export type TaskRow = {
  id: string
  name: string
  due: string | null
  done: number
  created_at: string
  completed_at: string | null
}

export type DocRow = {
  id: string
  title: string
  content: string
  created_at: string
  updated_at: string
}

export type HistoryRow = { command: string }
export type MaxIdRow = { m: number }
export type NoteJoinRow = { id: string; content: string; created_at: string; tag: string | null }
export type FolderMetaRow = { note_id: string; tagCount: number }

export type ClipRow = { id: number; kind: string; content: string; created_at: string }
export type FsEntryRow = { name: string; path: string; isDirectory: boolean; size: number; mtime: string }
export type PluginRow = { id: string; name: string; version: string; status: string; manifest_json: string; installed_at: string }
export type SessionRow = { sessionId: string; userId: string; profileId: string; username: string; displayName: string; workspaceRoot: string }
export type CalendarEventRow = { id: string; title: string; description: string; starts_at: string; ends_at: string | null; source: string; color: string; created_at: string }
export type BrowserBookmarkRow = { id: string; title: string; url: string; created_at: string }
export type BrowserHistoryRow = { id: number; url: string; title: string; visited_at: string }

export const api = {
  getDbPath: () => electron.meta.getDbPath(),
  getWorkspaceRoot: () => electron.meta.getWorkspaceRoot(),
  tasks: {
    list: () => electron.tasks.list() as Promise<TaskRow[]>,
    add: (payload: TaskRow) => electron.tasks.add(payload),
    updateDone: (payload: { id: string; done: number; completed_at: string | null }) => electron.tasks.updateDone(payload),
    updateName: (payload: { id: string; name: string }) => electron.tasks.updateName(payload),
    updateDue: (payload: { id: string; due: string | null }) => electron.tasks.updateDue(payload),
    delete: (payload: { id: string }) => electron.tasks.delete(payload),
  },
  docs: {
    list: () => electron.docs.list() as Promise<DocRow[]>,
    get: (id: string) => electron.docs.get({ id }) as Promise<DocRow | undefined>,
    add: (payload: DocRow) => electron.docs.add(payload),
    update: (payload: { id: string; title?: string; content?: string; updated_at: string }) => electron.docs.update(payload),
    delete: (id: string) => electron.docs.delete({ id }),
  },
  history: {
    push: (payload: { command: string; executed_at: string }) => electron.history.push(payload),
    list: (limit: number) => electron.history.list({ limit }) as Promise<HistoryRow[]>,
  },
  notes: {
    maxId: () => electron.notes.maxId() as Promise<MaxIdRow | undefined>,
    listJoin: () => electron.notes.listJoin() as Promise<NoteJoinRow[]>,
    add: (payload: { id: string; content: string; created_at: string }) => electron.notes.add(payload),
    addTag: (payload: { note_id: string; tag: string }) => electron.notes.addTag(payload),
    delete: (id: string) => electron.notes.delete({ id }),
    deleteTagFromAll: (tag: string) => electron.notes.deleteTagFromAll({ tag }),
    folderMeta: (tag: string) => electron.notes.folderMeta({ tag }) as Promise<FolderMetaRow[]>,
  },
  clips: {
    capture: () => electron.clips.capture(),
    list: () => electron.clips.list() as Promise<ClipRow[]>,
    restore: (id: number) => electron.clips.restore({ id }),
  },
  fs: {
    ensureDefaults: () => electron.fs.ensureDefaults(),
    listRecent: (limit?: number) => electron.fs.listRecent({ limit }) as Promise<FsEntryRow[]>,
    listDir: (path: string) => electron.fs.listDir({ path }) as Promise<FsEntryRow[]>,
    readFile: (path: string) => electron.fs.readFile({ path }) as Promise<string>,
    writeFile: (path: string, content: string) => electron.fs.writeFile({ path, content }),
    mkdir: (path: string) => electron.fs.mkdir({ path }),
    rename: (from: string, to: string) => electron.fs.rename({ from, to }),
    delete: (path: string) => electron.fs.delete({ path }),
    move: (from: string, to: string) => electron.fs.move({ from, to }),
    copy: (from: string, to: string) => electron.fs.copy({ from, to }),
  },
  plugins: {
    list: () => electron.plugins.list() as Promise<PluginRow[]>,
    install: (payload: { id: string; name: string; version: string; manifest_json: string }) => electron.plugins.install(payload),
    uninstall: (id: string) => electron.plugins.uninstall({ id }),
    enable: (id: string) => electron.plugins.enable({ id }),
    disable: (id: string) => electron.plugins.disable({ id }),
  },
  users: {
    list: () => electron.users.list(),
    create: (payload: { username: string; password: string; displayName?: string }) => electron.users.create(payload),
  },
  auth: {
    login: (payload: { username: string; password: string }) => electron.auth.login(payload),
    logout: () => electron.auth.logout(),
    currentSession: () => electron.auth.currentSession() as Promise<SessionRow | null>,
  },
  calendar: {
    list: () => electron.calendar.list() as Promise<CalendarEventRow[]>,
    add: (payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; source: string; color?: string; created_at: string }) => electron.calendar.add(payload),
    update: (payload: { id: string; title: string; description: string; starts_at: string; ends_at: string | null; color?: string }) => electron.calendar.update(payload),
    delete: (id: string) => electron.calendar.delete({ id }),
    importIcs: (content: string) => electron.calendar.importIcs({ content }) as Promise<{ imported: number }>,
  },
  notifications: {
    summary: () => electron.notifications.summary() as Promise<{ upcomingEvents: number }>,
  },
  browser: {
    bookmarksList: () => electron.browser.bookmarksList() as Promise<BrowserBookmarkRow[]>,
    bookmarkAdd: (payload: { id: string; title: string; url: string; created_at: string }) => electron.browser.bookmarkAdd(payload),
    bookmarkDelete: (id: string) => electron.browser.bookmarkDelete({ id }),
    historyList: (limit?: number) => electron.browser.historyList({ limit }) as Promise<BrowserHistoryRow[]>,
    historyAdd: (payload: { url: string; title: string }) => electron.browser.historyAdd(payload),
    historyClear: () => electron.browser.historyClear(),
  },
}

export const getDbPath = (): Promise<string> => api.getDbPath()

