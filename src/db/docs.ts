import { api } from './client'
import type { Doc } from '../types'

export async function getAllDocs(): Promise<Doc[]> {
  const rows = await api.docs.list()
  return rows.map((r) => ({
    id: String(r.id),
    title: r.title,
    content: r.content,
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  }))
}

export async function getDoc(id: string): Promise<Doc | null> {
  const row = await api.docs.get(id)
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
  await api.docs.add({
    id: doc.id,
    title: doc.title,
    content: doc.content,
    created_at: doc.createdAt.toISOString(),
    updated_at: doc.updatedAt.toISOString(),
  })
}

export async function updateDoc(id: string, updates: Partial<Doc>): Promise<void> {
  const now = new Date().toISOString()

  if (updates.title !== undefined && updates.content !== undefined) {
    await api.docs.update({ id, title: updates.title, content: updates.content, updated_at: now })
    return
  }

  if (updates.title !== undefined) {
    await api.docs.update({ id, title: updates.title, updated_at: now })
    return
  }

  if (updates.content !== undefined) {
    await api.docs.update({ id, content: updates.content, updated_at: now })
    return
  }

  // If nothing to update was provided, still bump updated_at.
  await api.docs.update({ id, updated_at: now })
}

export async function deleteDoc(id: string): Promise<void> {
  await api.docs.delete(id)
}

