import { db } from './client'
import type { Note } from '../types'

type Row = {
  id: string
  content: string
  created_at: string
  tag?: string | null
}

export async function getAllNotes(): Promise<Note[]> {
  const rows = await db.all<Row>(
    `SELECT n.id, n.content, n.created_at, t.tag
     FROM notes n
     LEFT JOIN note_tags t ON n.id = t.note_id
     ORDER BY n.created_at ASC`,
  )

  const byId = new Map<string, Note>()
  for (const r of rows) {
    const existing = byId.get(r.id)
    if (!existing) {
      byId.set(r.id, {
        id: String(r.id),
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

export async function addNote(note: Note): Promise<void> {
  await db.run('BEGIN')
  try {
    await db.run('INSERT INTO notes (id, content, created_at) VALUES (?, ?, ?)', [
      note.id,
      note.content,
      note.createdAt.toISOString(),
    ])

    for (const tag of note.tags) {
      await db.run('INSERT INTO note_tags (note_id, tag) VALUES (?, ?)', [note.id, tag])
    }

    await db.run('COMMIT')
  } catch (e) {
    await db.run('ROLLBACK')
    throw e
  }
}

export async function deleteNote(id: string): Promise<void> {
  await db.run('DELETE FROM notes WHERE id = ?', [id])
}

export async function getNotesByTag(tag: string): Promise<Note[]> {
  const rows = await db.all<Row>(
    `SELECT n.id, n.content, n.created_at, t.tag
     FROM notes n
     INNER JOIN note_tags t ON n.id = t.note_id
     WHERE t.tag = ?
     ORDER BY n.created_at ASC`,
    [tag],
  )

  const byId = new Map<string, Note>()
  for (const r of rows) {
    const existing = byId.get(r.id)
    if (!existing) {
      byId.set(r.id, {
        id: String(r.id),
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

export async function getAllTags(): Promise<string[]> {
  const rows = await db.all<{ tag: string }>('SELECT DISTINCT tag FROM note_tags ORDER BY tag ASC')
  return rows.map((r) => String(r.tag))
}

export async function removeTagFromAllNotes(tag: string): Promise<void> {
  await db.run('DELETE FROM note_tags WHERE tag = ?', [tag])
}

