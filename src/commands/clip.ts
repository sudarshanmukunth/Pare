import { format, isToday, isYesterday } from 'date-fns'
import { echo, error, info, out, success } from './lines'
import type { Ctx, TerminalLine } from './types'
import { api } from '../db/client'

function preview(s: string, max = 72): string {
  const one = s.replace(/\r?\n/g, ' ↵ ').trim()
  if (one.length <= max) return one
  return `${one.slice(0, max - 1)}…`
}

function clipWhen(d: Date) {
  if (isToday(d)) return `today, ${format(d, 'h:mma').toLowerCase()}`
  if (isYesterday(d)) return 'yesterday'
  return format(d, 'MMM d').toLowerCase()
}

export async function handleClip(tokens: string[], ctx: Ctx): Promise<TerminalLine[]> {
  void ctx
  const sub = (tokens[1] ?? '').toLowerCase()

  if (tokens.length === 1) {
    const r = await api.clips.capture()
    if (!r.ok) return [error(`✗ ${r.error}`)]
    return [
      success(`✓ clip #${r.clipId} saved as note (${r.kind}) — N${r.noteId.padStart(3, '0')}`),
    ]
  }

  if (sub === 'list') {
    const rows = await api.clips.list()
    if (!rows.length) {
      return [info('--- CLIPS ---'), out(''), echo('  (empty — paste something, then run clip)')]
    }
    const lines: TerminalLine[] = [info('--- CLIPS (last 20) ---'), out('')]
    for (const row of rows) {
      const when = clipWhen(new Date(row.created_at))
      const left = `  [${row.id}] #${row.kind}  ${preview(row.content)}`
      const pad = Math.max(2, 78 - left.length)
      lines.push(out(`${left}${' '.repeat(pad)}${when}`))
    }
    lines.push(out(''))
    lines.push(out('  clip <id> — copy that clip back to the clipboard'))
    return lines
  }

  const idRaw = tokens[1] ?? ''
  const id = Number.parseInt(idRaw, 10)
  if (!Number.isFinite(id) || id < 1 || String(id) !== idRaw.trim()) {
    return [error('✗ usage: clip  |  clip list  |  clip <id>')]
  }

  const r = await api.clips.restore(id)
  if (!r.ok) return [error(`✗ ${r.error}`)]
  return [success(`✓ copied clip #${id} to clipboard`)]
}
