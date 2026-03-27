import { endOfDay, format, formatDistanceToNow, isToday, isYesterday, isTomorrow, startOfDay } from 'date-fns'
import { listNotes } from '../store/notes'
import { stripTags } from '../utils/tagParser'
import { highlight } from '../utils/highlight'
import { error, echo, info, out } from './lines'
import type { TerminalLine } from './types'
import { getAllDocs } from '../db/docs'
import { getAllTasks } from '../db/tasks'
import type { Task } from '../types'

export type SearchFlags = {
  tasks: boolean
  notes: boolean
  tag?: string // folder name without '#'
}

export function parseSearchCommand(input: string): { query: string; flags: SearchFlags } {
  const q = input.match(/search\s+"([^"]*)"/i)?.[1] ?? ''
  const tasks = /--tasks\b/i.test(input)
  const notes = /--notes\b/i.test(input)

  const tagRaw = input.match(/--tag\s+(#[A-Za-z0-9-]+)/i)?.[1]
  const tag = tagRaw ? tagRaw.slice(1).toLowerCase() : undefined

  return { query: q, flags: { tasks, notes, tag } }
}

function dueLabel(due: Date, now: Date): string {
  const dueStart = due
  const dueEnd = endOfDay(dueStart)
  const todayStart = startOfDay(now)

  // overdue if the due day is before today (regardless of time)
  if (dueEnd < endOfDay(todayStart)) {
    const raw = formatDistanceToNow(dueEnd, { addSuffix: false }).toLowerCase()
    const cleaned = raw.replace(/^about\s+/i, '').trim()
    return `${cleaned} ago`
  }

  if (isToday(dueEnd)) return 'today'
  if (isTomorrow(dueEnd)) return 'tomorrow'
  return format(dueEnd, 'MMM d').toLowerCase()
}

function noteWhenLabel(d: Date) {
  if (isToday(d)) return `today, ${format(d, 'h:mma').toLowerCase()}`
  if (isYesterday(d)) return 'yesterday'
  return format(d, 'MMM d').toLowerCase()
}

function plural(n: number, word: string) {
  return n === 1 ? `${n} ${word}` : `${n} ${word}s`
}

export async function runSearch(query: string, flags: SearchFlags): Promise<TerminalLine[]> {
  const q = query.trim()
  const qLower = q.toLowerCase()
  const queryTokens = qLower.split(/\s+/).map((t) => t.trim()).filter(Boolean)
  const now = new Date()
  const sessionId = `${Date.now()}-${Math.random().toString(16).slice(2)}`

  const containsMatch = (value: string) => {
    const text = value.toLowerCase()
    if (!queryTokens.length) return false
    return queryTokens.every((tok) => text.includes(tok))
  }

  const tasksEnabled =
    flags.tasks || flags.notes
      ? flags.tasks
      : flags.tag
        ? false
        : true

  const notesEnabled =
    flags.tasks || flags.notes
      ? flags.notes || !!flags.tag
      : flags.tag
        ? true
        : true

  const docsEnabled = !(flags.tasks || flags.notes || flags.tag)

  const allNotes = await listNotes()
  const allDocs = docsEnabled ? await getAllDocs() : []
  const tasks = tasksEnabled ? await getAllTasks() : []

  // folder universe: tags + implicit inbox
  const folderSet = new Set<string>()
  for (const n of allNotes) {
    if (n.tags.length === 0) folderSet.add('inbox')
    else for (const t of n.tags) folderSet.add(t)
  }
  folderSet.add('inbox')

  if (flags.tag) {
    const tag = flags.tag.toLowerCase()
    const exists = tag === 'inbox' || folderSet.has(tag)
    if (!exists) return [error(`✗ error: folder #${tag} not found`)]
  }

  const taskMatches = tasksEnabled
    ? tasks.filter((t) => {
        const due = t.due ? dueLabel(t.due, now) : 'none'
        const nameMatch = containsMatch(t.name)
        const dueMatch = containsMatch(due)
        return nameMatch || dueMatch
      })
    : []

  const docMatches = docsEnabled
    ? allDocs.filter((d) => {
        const titleMatch = containsMatch(d.title)
        const contentMatch = containsMatch(d.content)
        const idMatch = containsMatch(d.id)
        return titleMatch || contentMatch || idMatch
      })
    : []

  // Notes: build folder sections (once per folder)
  const foldersToShow: string[] = []
  const tagScope = flags.tag ? flags.tag.toLowerCase() : undefined

  if (notesEnabled) {
    const candidateFolders = tagScope ? [tagScope] : [...folderSet]

    for (const folder of candidateFolders) {
      const folderNotes = allNotes.filter((n) => {
        const belongs = n.tags.length === 0 ? folder === 'inbox' : n.tags.includes(folder)
        if (!belongs) return false

        if (!qLower) return true
        const content = stripTags(n.content).toLowerCase()
        const folderMatch = containsMatch(folder)
        const contentMatch = containsMatch(content)
        return contentMatch || folderMatch
      })

      // only show folder sections that have at least one matching note
      if (folderNotes.length) foldersToShow.push(folder)
    }

    foldersToShow.sort((a, b) => {
      if (a === 'inbox') return 1
      if (b === 'inbox') return -1
      return a.localeCompare(b)
    })
    if (!foldersToShow.length && tagScope) foldersToShow.push(tagScope)
  }

  function taskRow(t: Task) {
    const id = `[#${String(t.id).padStart(3, '0')}]`
    const name = highlight(t.name, q)
    const due = t.due ? dueLabel(t.due, now) : 'none'
    const dueText = `due: ${due}`
    const left = `${id} ${name}`
    const dueColStart = 46
    const padding = Math.max(1, dueColStart - left.length)
    return `  ${left}${' '.repeat(padding)}${dueText}`
  }

  function noteRow(n: (typeof allNotes)[number]) {
    const id = `[N${String(n.id).padStart(3, '0')}]`
    const content = stripTags(n.content)
    const shown = highlight(content, q)
    const left = `${id} ${shown}`
    const when = noteWhenLabel(n.createdAt)
    const right = `[${when}]`
    const dueColStart = 54
    const padding = Math.max(2, dueColStart - left.length)
    return `  ${left}${' '.repeat(padding)}${right}`
  }

  const noteRows: Array<{ folder: string; notes: typeof allNotes }> = []
  let notesCount = 0
  for (const folder of foldersToShow) {
    const sectionNotes = allNotes.filter((n) => {
      const belongs = n.tags.length === 0 ? folder === 'inbox' : n.tags.includes(folder)
      if (!belongs) return false
      if (!qLower) return true
      const content = stripTags(n.content).toLowerCase()
      const folderMatch = containsMatch(folder)
      const contentMatch = containsMatch(content)
      return contentMatch || folderMatch
    })
    if (!sectionNotes.length) continue
    notesCount += sectionNotes.length
    noteRows.push({ folder, notes: sectionNotes })
  }

  const tasksCount = taskMatches.length
  const docsCount = docMatches.length
  const foldersCount = noteRows.filter((r) => containsMatch(r.folder)).length
  const totalResults = tasksCount + notesCount + foldersCount + docsCount

  if (!qLower) {
    return [info(`--- SEARCH · "" · 0 results ---`), echo('  nothing found for "" in dim text')]
  }

  if (totalResults === 0) {
    const header = `--- SEARCH · "${q}" · 0 results ---`
    return [info(header), echo(`  nothing found for "${q}" in dim text`)]
  }

  const header = `--- SEARCH · "${q}" · ${totalResults} results ---`
  const lines: TerminalLine[] = [info(header), out('')]

  if (tasksEnabled) {
    lines.push(out('  TASKS'))
    for (const t of taskMatches.sort((a, b) => Number(a.id) - Number(b.id))) {
      lines.push(out(taskRow(t)))
    }
    if (!taskMatches.length && notesEnabled) {
      // leave TASKS section empty (spec doesn't request)
    }
    lines.push(out(''))
  }

  if (notesEnabled) {
    for (const row of noteRows) {
      lines.push({
        id: `sel:folder:${sessionId}:${row.folder}`,
        kind: 'info',
        text: `  NOTES · #${row.folder}`,
      })
      for (const n of row.notes.sort((a, b) => Number(a.id) - Number(b.id))) {
        lines.push(out(noteRow(n)))
      }
      lines.push(out(''))
    }
    if (lines[lines.length - 1]?.text === '') lines.pop()
  }

  if (docsEnabled) {
    function docWhenLabel(d: Date) {
      if (isToday(d)) return 'today'
      if (isYesterday(d)) return 'yesterday'
      return format(d, 'MMM d').toLowerCase()
    }

    function docSnippet(content: string) {
      const lower = content.toLowerCase()
      const firstToken = queryTokens[0] ?? qLower
      const idx = lower.indexOf(firstToken)
      if (idx < 0) return ''
      const start = Math.max(0, idx - 24)
      const end = Math.min(content.length, idx + firstToken.length + 24)
      const raw = content.slice(start, end).replace(/\s+/g, ' ').trim()
      return highlight(raw, q)
    }

    function docRow(d: (typeof allDocs)[number]) {
      const id = `[${d.id}]`
      const title = highlight(d.title, q)
      const updated = `updated: ${docWhenLabel(d.updatedAt)}`
      const left = `${id} ${title}`
      const col = 46
      const padding = Math.max(1, col - left.length)
      const snippet = docSnippet(d.content)
      return `  ${left}${' '.repeat(padding)}${updated}${snippet ? ` — ${snippet}` : ''}`
    }

    lines.push(out(''))
    lines.push(out('  DOCS'))
    for (const d of docMatches.sort((a, b) => a.id.localeCompare(b.id))) {
      lines.push({
        id: `sel:doc:${sessionId}:${d.id}`,
        kind: 'out',
        text: docRow(d),
      })
    }
  }

  lines.push(out(''))
  lines.push(
    out(
      `  ${plural(notesCount, 'note')} · ${plural(tasksCount, 'task')} · ${plural(foldersCount, 'folder')} · ${plural(docsCount, 'doc')}`,
    ),
  )

  return lines
}

