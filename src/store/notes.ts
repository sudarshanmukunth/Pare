import { extractTags } from '../utils/tagParser'
import { db } from '../db/client'

export type Note = {
  id: string // padded numeric string (e.g. "001")
  content: string // raw content (may include hashtags)
  tags: string[] // extracted hashtags (lowercased, no '#')
  createdAt: Date
}

type MaxIdRow = { m: number }
type NoteJoinRow = { id: string; content: string; created_at: string; tag: string | null }
type FolderMetaRow = { note_id: string; tagCount: number }

function formatNoteId(n: number) {
  return String(n).padStart(3, '0')
}

async function nextId(): Promise<string> {
  // SQLite note ids are stored as padded numeric strings. We generate the next one by reading max(id).
  const row = await db.get<MaxIdRow>('SELECT COALESCE(MAX(CAST(id AS INTEGER)), 0) AS m FROM notes', [])
  const m = Number(row?.m ?? 0)
  return formatNoteId(m + 1)
}

export async function addNote(content: string): Promise<Note> {
  const tags = extractTags(content)
  const createdAt = new Date()
  const id = await nextId()

  await db.run('INSERT INTO notes (id, content, created_at) VALUES (?, ?, ?)', [id, content, createdAt.toISOString()])
  for (const tag of tags) {
    await db.run('INSERT INTO note_tags (note_id, tag) VALUES (?, ?)', [id, tag])
  }

  return { id, content, tags, createdAt }
}

export async function listNotes(): Promise<Note[]> {
  const rows = await db.all<NoteJoinRow>(
    `SELECT n.id, n.content, n.created_at, t.tag
     FROM notes n
     LEFT JOIN note_tags t ON n.id = t.note_id
     ORDER BY n.created_at ASC`,
  )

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

  const meta = await db.all<FolderMetaRow>(
    `SELECT note_id, COUNT(*) AS tagCount
     FROM note_tags
     WHERE tag = ?
     GROUP BY note_id`,
    [tag],
  )

  const deletedNotes = meta.length
  const movedToInbox = meta.filter((r) => Number(r.tagCount) === 1).length

  await db.run('DELETE FROM note_tags WHERE tag = ?', [tag])
  return { deletedNotes, movedToInbox }
}

