import { format } from 'date-fns'
import { parseDueDate } from '../utils/dateParser'
import { formatTaskId } from '../utils/format'
import { error, out, success } from './lines'
import { firstDoubleQuoted } from './parse'
import type { Ctx, TerminalLine } from './types'
import { addTask, getAllTasks, updateTask } from '../db/tasks'
import type { Task } from '../types'

function toTaskId(raw: string): string {
  const cleaned = raw.replace(/^\[#?/, '').replace(/\]$/, '')
  const n = Number(cleaned)
  return String(Number.isFinite(n) ? n : 0).padStart(3, '0')
}

function formatDue(d?: Date): string | null {
  if (!d) return null
  return format(d, 'yyyy-MM-dd')
}

export async function handleTask(raw: string, tokens: string[], ctx: Ctx): Promise<TerminalLine[]> {
  void ctx
  const sub = (tokens[1] ?? '').toLowerCase()
  const tasks = await getAllTasks()

  if (sub === 'list') {
    const open = tasks
      .filter((t) => !t.done)
      .sort((a, b) => Number(a.id) - Number(b.id))
    if (!open.length) return [out('(no tasks)')]
    return open.map((t) => out(`[#${String(t.id).padStart(3, '0')}] ${t.name}${t.due ? `  due: ${formatDue(t.due)}` : ''}`))
  }

  if (sub === 'done') {
    const rawId = tokens[2]
    if (!rawId) return [error('✗ error: usage: task done <id>')]
    const target = toTaskId(rawId)
    const found = tasks.find((t) => String(t.id).toLowerCase() === target.toLowerCase())
    if (!found) return [error('✗ error: task not found')]
    if (found.done) return [out(`(already done) [${formatTaskId(Number(found.id))}] ${found.name}`)]
    await updateTask(String(found.id), { done: true })
    return [success(`✓ task done [${formatTaskId(Number(found.id))}]`)]
  }

  if (sub === 'add') {
    const name = firstDoubleQuoted(raw)
    if (!name) return [error('✗ error: task name must be in double quotes')]

    const dueStartIndex = tokens.findIndex((t) => t.toLowerCase().startsWith('due:'))
    const dueProvided = dueStartIndex !== -1

    let dueDate: Date | undefined = undefined
    if (dueProvided) {
      const first = tokens[dueStartIndex]
      const firstExpr = first.slice(4) // after "due:"
      const restExpr = tokens.slice(dueStartIndex + 1).join(' ')
      const dueInput = `${firstExpr} ${restExpr}`.trim()
      dueDate = parseDueDate(dueInput)
      if (!dueDate) {
        return [
          error('✗ error: couldn\'t parse due date — try "today", "friday", "dec 25", or "in 3 days"'),
        ]
      }
    }

    const nextId = (tasks.reduce((m, t) => Math.max(m, Number(t.id)), 0) || 0) + 1
    const nextIdPadded = String(nextId).padStart(3, '0')
    const task: Task = {
      id: nextIdPadded,
      name,
      due: dueDate,
      done: false,
      createdAt: new Date(),
      completedAt: undefined,
    }
    await addTask(task)

    const base = `✓ task added [#${nextIdPadded}]`
    if (!dueProvided) return [success(base)]

    const dueLabel = `due ${format(dueDate as Date, 'EEEE, MMM d').toLowerCase()}`
    return [success(`${base} — ${dueLabel}`)]
  }

  return [error('✗ unknown command — type help to see what’s available')]
}

