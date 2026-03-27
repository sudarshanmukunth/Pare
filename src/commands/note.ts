import { format, isYesterday, isToday } from 'date-fns'
import { error, echo, info, out, success } from './lines'
import { firstDoubleQuoted } from './parse'
import type { Ctx, TerminalLine } from './types'
import { addNote, listNotes } from '../store/notes'
import { stripTags } from '../utils/tagParser'

export async function handleNote(raw: string, tokens: string[], ctx: Ctx): Promise<TerminalLine[]> {
  void ctx
  const sub = (tokens[1] ?? '').toLowerCase()

  if (sub === 'list') {
    const filter = (tokens[2] ?? '').trim()
    const filterTag = filter.startsWith('#') ? filter.slice(1).toLowerCase() : filter.toLowerCase()

    const all = (await listNotes()).sort((a, b) => Number(a.id) - Number(b.id))

    function folderOf(note: (typeof all)[number]) {
      return note.tags.length ? note.tags : ['inbox']
    }

    function noteMatches(note: (typeof all)[number]) {
      if (!filterTag) return true
      if (filterTag === 'inbox') return note.tags.length === 0
      return note.tags.includes(filterTag)
    }

    const folders: string[] = []
    if (filterTag) {
      folders.push(filterTag === 'inbox' ? 'inbox' : filterTag)
    } else {
      const seen = new Set<string>()
      for (const note of all) {
        if (!noteMatches(note)) continue
        const tags = folderOf(note)
        for (const t of tags) {
          if (!seen.has(t)) {
            seen.add(t)
            folders.push(t)
          }
        }
      }

      folders.sort((a, b) => {
        if (a === 'inbox') return 1
        if (b === 'inbox') return -1
        return a.localeCompare(b)
      })

      if (!folders.length) folders.push('inbox')
    }

    function noteWhen(d: Date) {
      if (isToday(d)) return `today, ${format(d, 'h:mma').toLowerCase()}`
      if (isYesterday(d)) return 'yesterday'
      return format(d, 'MMM d').toLowerCase()
    }

    const dueColStart = 58
    function noteRow(n: (typeof all)[number]) {
      const idStr = `N${n.id.padStart(3, '0')}`
      const content = stripTags(n.content)
      const left = `[${idStr}] ${content}`
      const due = `[${noteWhen(n.createdAt)}]`
      const padding = Math.max(2, dueColStart - left.length)
      return `  ${left}${' '.repeat(padding)}${due}`
    }

    const lines: TerminalLine[] = [info('--- NOTES ---'), out('')]

    for (let i = 0; i < folders.length; i++) {
      const folder = folders[i]
      lines.push(info(`  #${folder}`))

      const folderNotes = all.filter((n) => {
        if (folder === 'inbox') return n.tags.length === 0
        return n.tags.includes(folder)
      })

      if (!folderNotes.length) {
        lines.push(echo('  nothing here.'))
      } else {
        for (const n of folderNotes) lines.push(out(noteRow(n)))
      }

      if (i !== folders.length - 1) lines.push(out(''))
    }

    return lines
  }

  // If it's not `note list`, treat it as `note "content"` (add note).
  const text = firstDoubleQuoted(raw)
  if (!text) return [error('✗ error: note content must be in double quotes')]
  await addNote(text)
  return [success('✓ note saved')]
}

