import { api } from './client'
import type { Task } from '../types'

function parseMaybeDate(v: string | null): Date | undefined {
  if (!v) return undefined
  const d = new Date(String(v))
  if (Number.isNaN(d.getTime())) return undefined
  return d
}

export async function getAllTasks(): Promise<Task[]> {
  const rows = await api.tasks.list()
  return rows.map((r) => ({
    id: String(r.id),
    name: r.name,
    due: parseMaybeDate(r.due),
    done: Boolean(r.done),
    createdAt: new Date(r.created_at),
    completedAt: parseMaybeDate(r.completed_at),
  }))
}

export async function addTask(task: Task): Promise<void> {
  await api.tasks.add({
    id: task.id,
    name: task.name,
    due: task.due ? task.due.toISOString() : null,
    done: task.done ? 1 : 0,
    created_at: task.createdAt.toISOString(),
    completed_at: task.completedAt ? task.completedAt.toISOString() : null,
  })
}

export async function updateTask(id: string, updates: Partial<Task>): Promise<void> {
  if (updates.done !== undefined) {
    await api.tasks.updateDone({
      id,
      done: updates.done ? 1 : 0,
      completed_at: updates.done ? new Date().toISOString() : null,
    })
  }
  if (updates.name !== undefined) {
    await api.tasks.updateName({ id, name: updates.name })
  }
  if (updates.due !== undefined) {
    await api.tasks.updateDue({ id, due: updates.due ? updates.due.toISOString() : null })
  }
}

export async function deleteTask(id: string): Promise<void> {
  await api.tasks.delete({ id })
}

