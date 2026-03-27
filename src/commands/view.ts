import {
  addDays,
  format,
  formatDistanceToNow,
  isThisWeek,
  isToday,
  isYesterday,
  startOfWeek,
} from 'date-fns'
import { error, echo, info, out } from './lines'
import type { Ctx, TerminalLine } from './types'
import { listNotes } from '../store/notes'
import { stripTags } from '../utils/tagParser'
import { getAllTasks } from '../db/tasks'

function toDueLabel(due: Date, today: Date): string {
  const tomorrow = addDays(today, 1)
  if (isToday(due)) return 'today'
  if (due.getTime() === tomorrow.getTime()) return 'tomorrow'

  if (isThisWeek(due, { weekStartsOn: 1 })) return format(due, 'EEEE').toLowerCase()
  return format(due, 'MMM d').toLowerCase()
}

function toOverdueLabel(due: Date): string {
  const raw = formatDistanceToNow(due, { addSuffix: false })
  const cleaned = raw.replace(/^about\s+/i, '')
  return `${cleaned} ago`.toLowerCase()
}

function taskRow(id: number, name: string, dueLabel: string, dueColStart = 46) {
  const idStr = `[#${String(id).padStart(3, '0')}]`
  const left = `${idStr} ${name}`
  const dueText = `due: ${dueLabel}`
  const padding = Math.max(1, dueColStart - left.length)
  return `${left}${' '.repeat(padding)}${dueText}`
}

function noteRow(id: string, text: string, createdAt: Date): string {
  const idStr = `[N${String(id).padStart(3, '0')}]`
  const time = format(createdAt, 'h:mma').toLowerCase() // e.g. 2:34pm
  const left = `${idStr} ${text}`
  const right = isToday(createdAt)
    ? `[today, ${time}]`
    : isYesterday(createdAt)
      ? '[yesterday]'
      : `[${format(createdAt, 'MMM d').toLowerCase()}]`
  const padding = Math.max(2, 54 - left.length)
  return `${left}${' '.repeat(padding)}${right}`
}

export async function handleView(tokens: string[], ctx: Ctx): Promise<TerminalLine[]> {
  const cmd = (tokens[0] ?? '').toLowerCase()
  const now = ctx.now()
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const notes = await listNotes()
  const allTasks = await getAllTasks()

  if (cmd === 'today') {
    const tasksWithDue = allTasks
      .filter((t) => !!t.due)
      .map((t) => ({ task: t, dueDate: t.due as Date }))

    const tasksDueToday = tasksWithDue
      .filter((x) => isToday(x.dueDate))
      .map((x) => x.task)
      .sort((a, b) => Number(a.id) - Number(b.id))

    const overdueTasks = tasksWithDue
      .filter((x) => x.dueDate < todayDate && !x.task.done)
      .map((x) => x.task)
      .sort(
        (a, b) =>
          ((a.due as Date).getTime() - (b.due as Date).getTime()) ||
          Number(a.id) - Number(b.id),
      )

    const notesToday = notes
      .filter((n) => isToday(n.createdAt))
      .sort((a, b) => Number(a.id) - Number(b.id))

    const header = `--- TODAY · ${format(todayDate, 'EEEE, MMM d')} ---`
    const lines: TerminalLine[] = [info(header)]

    lines.push(out('[ TASKS ]'))
    if (!tasksDueToday.length) lines.push(echo('  nothing here.'))
    else
      tasksDueToday.forEach((t) => {
        const dueLabel = 'today'
        lines.push(out(taskRow(Number(t.id), t.name, dueLabel)))
      })

    lines.push(error('[ OVERDUE ]'))
    if (!overdueTasks.length) lines.push(echo('  nothing here.'))
    else
      overdueTasks.forEach((t) => {
        const dueDate = t.due ?? todayDate
        const dueLabel = toOverdueLabel(dueDate)
        lines.push(error(taskRow(Number(t.id), t.name, dueLabel)))
      })

    lines.push(out('[ NOTES ]'))
    if (!notesToday.length) {
      lines.push(echo('  nothing here.'))
    } else {
      // Group by hashtag folder (inbox if no tags).
      const groups = new Map<string, typeof notesToday>()
      for (const n of notesToday) {
        if (!n.tags.length) {
          const folder = 'inbox'
          if (!groups.has(folder)) groups.set(folder, [])
          groups.get(folder)!.push(n)
        } else {
          for (const t of n.tags) {
            const folder = t
            if (!groups.has(folder)) groups.set(folder, [])
            groups.get(folder)!.push(n)
          }
        }
      }

      const folderOrder = Array.from(groups.keys()).sort((a, b) => {
        if (a === 'inbox') return 1
        if (b === 'inbox') return -1
        return a.localeCompare(b)
      })

      for (const folder of folderOrder) {
        lines.push(info(`  #${folder}`))
        const folderNotes = groups.get(folder) ?? []
        for (const n of folderNotes.sort((a, b) => Number(a.id) - Number(b.id))) lines.push(out(noteRow(n.id, stripTags(n.content), n.createdAt)))
      }
    }

    const done = tasksDueToday.filter((t) => t.done).length
    const pending = tasksDueToday.filter((t) => !t.done).length
    const overdueCount = overdueTasks.length
    lines.push(out(''))
    lines.push(out(`  [${done}] done · [${pending}] pending · [${overdueCount}] overdue`))
    return lines
  }

  if (cmd === 'week') {
    const weekStart = startOfWeek(todayDate, { weekStartsOn: 1 })
    const weekEnd = addDays(weekStart, 6)
    const header = `--- THIS WEEK · [${format(weekStart, 'EEE')} ${format(weekStart, 'dd')}] – [${format(
      weekEnd,
      'EEE',
    )} ${format(weekEnd, 'dd')}] ---`

    const tasksInWeek = allTasks
      .filter((t) => !!t.due)
      .map((t) => {
        const dueDate = t.due as Date
        return { task: t, dueDate, key: format(dueDate, 'yyyy-MM-dd') }
      })
      .filter((x) => x.dueDate >= weekStart && x.dueDate <= weekEnd && !x.task.done)

    const overdueInWeek = tasksInWeek
      .filter((x) => x.dueDate < todayDate)
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime() || Number(a.task.id) - Number(b.task.id))

    // For the day-by-day section, hide overdue tasks to avoid duplication.
    // They still affect the bottom summary counts.
    const pendingInWeek = tasksInWeek
      .filter((x) => x.dueDate >= todayDate)
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())

    const dayOrder = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
    const dayKeys = dayOrder.map((d) => format(d, 'yyyy-MM-dd'))
    const dayTasks = dayOrder.map((day, idx) => ({
      day,
      tasks: pendingInWeek
        .filter((x) => x.key === dayKeys[idx])
        .sort((a, b) => Number(a.task.id) - Number(b.task.id)),
    }))

    const totalByDay = dayKeys.map((key) => tasksInWeek.filter((x) => x.key === key).length)

    const lines: TerminalLine[] = [info(header)]

    // Notes created during this week, grouped by folder.
    const notesThisWeek = notes.filter((n) => isThisWeek(n.createdAt, { weekStartsOn: 1 }))
    const grouped = new Map<string, typeof notesThisWeek>()
    for (const n of notesThisWeek) {
      if (!n.tags.length) {
        const folder = 'inbox'
        if (!grouped.has(folder)) grouped.set(folder, [])
        grouped.get(folder)!.push(n)
      } else {
        for (const t of n.tags) {
          const folder = t
          if (!grouped.has(folder)) grouped.set(folder, [])
          grouped.get(folder)!.push(n)
        }
      }
    }
    const folderOrder = Array.from(grouped.keys()).sort((a, b) => {
      if (a === 'inbox') return 1
      if (b === 'inbox') return -1
      return a.localeCompare(b)
    })

    // OVERDUE at top (red)
    lines.push(error('[ OVERDUE ]'))
    if (!overdueInWeek.length) {
      lines.push(echo('  nothing here.'))
    } else {
      overdueInWeek.forEach(({ task, dueDate }) => {
        const dueLabel = toOverdueLabel(dueDate)
        lines.push(error(taskRow(Number(task.id), task.name, dueLabel)))
      })
    }

    dayTasks.forEach(({ day, tasks }) => {
      if (!tasks.length) return
      lines.push(out(`--- ${format(day, 'EEE').toLowerCase()} ---`))
      tasks.forEach(({ task }) => {
        const dueLabel = toDueLabel(task.due as Date, todayDate)
        lines.push(out(taskRow(Number(task.id), task.name, dueLabel)))
      })
    })

    if (notesThisWeek.length) {
      lines.push(out(''))
      lines.push(out('[ NOTES ]'))
      for (const folder of folderOrder) {
        const folderNotes = grouped.get(folder) ?? []
        lines.push(info(`  #${folder}`))
        for (const n of folderNotes.sort((a, b) => Number(a.id) - Number(b.id))) {
          lines.push(out(noteRow(n.id, stripTags(n.content), n.createdAt)))
        }
        lines.push(out(''))
      }
      if (lines[lines.length - 1]?.text === '') lines.pop()
    }

    lines.push(out(''))
    lines.push(
      out(
        `  ${dayOrder
          .map((d, i) => `${format(d, 'eee').slice(0, 3).toLowerCase()}: ${totalByDay[i]}`)
          .join(' · ')}`,
      ),
    )
    return lines
  }

  return [echo('  nothing here.')]
}

