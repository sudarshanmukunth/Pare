import { extractTags } from '../utils/tagParser'
import { api } from '../db/client'

export type Note = {
  id: string // padded numeric string (e.g. "001")
  content: string // raw content (may include hashtags)
  tags: string[] // extracted hashtags (lowercased, no '#')
  createdAt: Date
}

function formatNoteId(n: number) {
  return String(n).padStart(3, '0')
}

async function nextId(): Promise<string> {
  // SQLite note ids are stored as padded numeric strings. We generate the next one by reading max(id).
  const row = await api.notes.maxId()
  const m = Number(row?.m ?? 0)
  return formatNoteId(m + 1)
}

export async function addNote(content: string): Promise<Note> {
  const tags = extractTags(content)
  const createdAt = new Date()
  const id = await nextId()

  await api.notes.add({ id, content, created_at: createdAt.toISOString() })
  for (const tag of tags) {
    await api.notes.addTag({ note_id: id, tag })
  }

  return { id, content, tags, createdAt }
}

export async function listNotes(): Promise<Note[]> {
  const rows = await api.notes.listJoin()

  const byId = new Map<string, Note>()
  for (const r of rows) {
    const id = String(r.id)
    const existing = byId.get(id)
    if (!existing) {
      byId.set(id, {
        id,
        content: r.content,
        tags: r.tag ? [String(r.tag)] : [],
        createdAt: new Date(r.created_at),
      })
    } else if (r.tag) {
      existing.tags.push(String(r.tag))
    }
  }

  return Array.from(byId.values())
}

export async function deleteFolder(tagName: string): Promise<{ deletedNotes: number; movedToInbox: number }> {
  const tag = tagName.replace(/^#/, '').toLowerCase()
  if (!tag) return { deletedNotes: 0, movedToInbox: 0 }

  const meta = await api.notes.folderMeta(tag)

  const deletedNotes = meta.length
  const movedToInbox = meta.filter((r) => Number(r.tagCount) === 1).length

  await api.notes.deleteTagFromAll(tag)
  return { deletedNotes, movedToInbox }
}

