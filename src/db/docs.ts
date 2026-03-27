import { db } from './client'
import type { Doc } from '../types'

type DocRow = {
  id: string
  title: string
  content: string
  created_at: string
  updated_at: string
}

export async function getAllDocs(): Promise<Doc[]> {
  const rows = await db.all<DocRow>('SELECT id, title, content, created_at, updated_at FROM docs ORDER BY updated_at DESC')
  return rows.map((r) => ({
    id: String(r.id),
    title: r.title,
    content: r.content,
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  }))
}

export async function getDoc(id: string): Promise<Doc | null> {
  const row = await db.get<DocRow>('SELECT id, title, content, created_at, updated_at FROM docs WHERE id = ?', [id])
  if (!row) return null
  return {
    id: String(row.id),
    title: row.title,
    content: row.content,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  }
}

export async function addDoc(doc: Doc): Promise<void> {
  await db.run('INSERT INTO docs (id, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [
    doc.id,
    doc.title,
    doc.content,
    doc.createdAt.toISOString(),
    doc.updatedAt.toISOString(),
  ])
}

export async function updateDoc(id: string, updates: Partial<Doc>): Promise<void> {
  const now = new Date().toISOString()

  if (updates.title !== undefined && updates.content !== undefined) {
    await db.run('UPDATE docs SET title = ?, content = ?, updated_at = ? WHERE id = ?', [updates.title, updates.content, now, id])
    return
  }

  if (updates.title !== undefined) {
    await db.run('UPDATE docs SET title = ?, updated_at = ? WHERE id = ?', [updates.title, now, id])
    return
  }

  if (updates.content !== undefined) {
    await db.run('UPDATE docs SET content = ?, updated_at = ? WHERE id = ?', [updates.content, now, id])
    return
  }

  // If nothing to update was provided, still bump updated_at.
  await db.run('UPDATE docs SET updated_at = ? WHERE id = ?', [now, id])
}

export async function deleteDoc(id: string): Promise<void> {
  await db.run('DELETE FROM docs WHERE id = ?', [id])
}

