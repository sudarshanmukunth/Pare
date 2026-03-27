import { api } from './client'
import type { Note } from '../types'

export async function getAllNotes(): Promise<Note[]> {
  const rows = await api.notes.listJoin()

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
  await api.notes.add({ id: note.id, content: note.content, created_at: note.createdAt.toISOString() })
  for (const tag of note.tags) {
    await api.notes.addTag({ note_id: note.id, tag })
  }
}

export async function deleteNote(id: string): Promise<void> {
  await api.notes.delete(id)
}

export async function getNotesByTag(tag: string): Promise<Note[]> {
  const all = await getAllNotes()
  const filtered = all.filter((n) => n.tags.includes(tag))

  const byId = new Map<string, Note>()
  for (const r of filtered) {
    const existing = byId.get(r.id)
    if (!existing) {
      byId.set(r.id, {
        id: String(r.id),
        content: r.content,
        tags: r.tags,
        createdAt: r.createdAt,
      })
    } else {
      existing.tags.push(...r.tags)
    }
  }

  return Array.from(byId.values())
}

export async function getAllTags(): Promise<string[]> {
  const rows = await api.notes.listJoin()
  const set = new Set<string>()
  for (const r of rows) {
    if (r.tag) set.add(String(r.tag))
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b))
}

export async function removeTagFromAllNotes(tag: string): Promise<void> {
  await api.notes.deleteTagFromAll(tag)
}

