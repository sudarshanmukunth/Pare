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

export const api = {
  getDbPath: () => electron.meta.getDbPath(),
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
}

export const getDbPath = (): Promise<string> => api.getDbPath()

