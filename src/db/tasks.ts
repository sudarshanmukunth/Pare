import { db } from './client'
import type { Task } from '../types'

type TaskRow = {
  id: string
  name: string
  due: string | null
  done: number
  created_at: string
  completed_at: string | null
}

function parseMaybeDate(v: string | null): Date | undefined {
  if (!v) return undefined
  const d = new Date(String(v))
  if (Number.isNaN(d.getTime())) return undefined
  return d
}

export async function getAllTasks(): Promise<Task[]> {
  const rows = await db.all<TaskRow>(
    'SELECT id, name, due, done, created_at, completed_at FROM tasks ORDER BY created_at ASC',
  )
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
  await db.run(
    'INSERT INTO tasks (id, name, due, done, created_at, completed_at) VALUES (?, ?, ?, ?, ?, ?)',
    [
      task.id,
      task.name,
      task.due ? task.due.toISOString() : null,
      task.done ? 1 : 0,
      task.createdAt.toISOString(),
      task.completedAt ? task.completedAt.toISOString() : null,
    ],
  )
}

export async function updateTask(id: string, updates: Partial<Task>): Promise<void> {
  if (updates.done !== undefined) {
    await db.run('UPDATE tasks SET done = ?, completed_at = ? WHERE id = ?', [
      updates.done ? 1 : 0,
      updates.done ? new Date().toISOString() : null,
      id,
    ])
  }
  if (updates.name !== undefined) {
    await db.run('UPDATE tasks SET name = ? WHERE id = ?', [updates.name, id])
  }
  if (updates.due !== undefined) {
    await db.run('UPDATE tasks SET due = ? WHERE id = ?', [updates.due ? updates.due.toISOString() : null, id])
  }
}

export async function deleteTask(id: string): Promise<void> {
  await db.run('DELETE FROM tasks WHERE id = ?', [id])
}

