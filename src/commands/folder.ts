import { error, echo, info, out, success } from './lines'
import type { Ctx, TerminalLine } from './types'
import { deleteFolder, listNotes } from '../store/notes'

export async function handleFolder(tokens: string[], ctx: Ctx): Promise<TerminalLine[]> {
  void ctx
  const sub = (tokens[1] ?? '').toLowerCase()

  if (sub === 'list') {
    const notes = await listNotes()
    const counts = new Map<string, number>()
    let inboxCount = 0

    for (const n of notes) {
      if (!n.tags.length) {
        inboxCount += 1
        continue
      }
      for (const t of n.tags) counts.set(t, (counts.get(t) ?? 0) + 1)
    }

    const folders = [...counts.keys()].sort((a, b) => a.localeCompare(b))
    if (inboxCount > 0) folders.push('inbox')

    const lines: TerminalLine[] = [info('--- FOLDERS ---'), out('')]
    if (!folders.length) {
      lines.push(echo('  nothing here.'))
      return lines
    }

    for (let i = 0; i < folders.length; i++) {
      const folder = folders[i]
      const count = folder === 'inbox' ? inboxCount : counts.get(folder) ?? 0
      const left = `  #${folder}`
      const pad = Math.max(1, 14 - left.length)
      const word = count === 1 ? 'note' : 'notes'
      lines.push(out(`${left}${' '.repeat(pad)}${count} ${word}`))
    }

    return lines
  }

  if (sub === 'delete') {
    const token = tokens[2] ?? ''
    const tag = token.startsWith('#') ? token.slice(1) : token
    const clean = tag.trim().toLowerCase()

    if (!clean) return [error('✗ error: usage: folder delete #tagname')]

    const { movedToInbox } = await deleteFolder(clean)
    return [success(`✓ #${clean} deleted · ${movedToInbox} notes moved to #inbox`)]
  }

  return [error('✗ error: unknown folder command')]
}

