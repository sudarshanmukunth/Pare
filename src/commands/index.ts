import type { Ctx, TerminalLine } from './types'
import { echo, error, info, out, success } from './lines'
import { handleTask } from './task'
import { handleNote } from './note'
import { handleFolder } from './folder'
import { handleView } from './view'
import { tokenize } from './tokenize'
import { parseSearchCommand, runSearch } from './search'
import { handleTxtdoc } from './txtdoc'
import { handleClip } from './clip'

export type { Ctx, LineKind, TerminalLine } from './types'

export function helpLines(): TerminalLine[] {
  return [
    info('--- HELP ---'),
    out(''),
    info('TASKS'),
    out('  task add "name" due:friday|today|tomorrow|YYYY-MM-DD'),
    out('  task list'),
    out('  task done <id>'),
    out(''),
    info('NOTES'),
    out('  note "your note here #tag"'),
    out('  note list'),
    out('  note list #tag'),
    out(''),
    info('CLIPBOARD'),
    out('  clip              — save clipboard as a note (smart: url / code / text)'),
    out('  clip list         — last 20 clips'),
    out('  clip <id>         — copy clip back to clipboard'),
    out(''),
    info('FOLDERS'),
    out('  folder list'),
    out('  folder delete #tag'),
    out(''),
    info('VIEWS'),
    out('  today'),
    out('  week'),
    out(''),
    info('TXTDOC'),
    out('  txtdoc new "title"'),
    out('  txtdoc open D001'),
    out('  txtdoc list'),
    out('  :save'),
    out('  :discard'),
    out('  :close'),
    out(''),
    info('SEARCH'),
    out('  search "query"'),
    out('  search "query" --tasks|--notes|--tag #work'),
    out('  (search also checks txtdocs)'),
    out(''),
    info('EXPORT'),
    out('  export <id> --txt'),
    out('  export <id> --pdf'),
    out('  export #tag --txt/--pdf'),
    out('  export all --txt/--pdf'),
    out(''),
    info('UTILS'),
    out('  clear'),
  ]
}

export async function handleCommand(rawInput: string, ctx: Ctx): Promise<TerminalLine[]> {
  const input = rawInput.trim()
  if (!input) return []

  const tokens = tokenize(input).map((t) => t.trim()).filter(Boolean)
  const cmd = (tokens[0] ?? '').toLowerCase()
  const lines: TerminalLine[] = [echo(`> ${input}`)]

  if (!cmd) return []
  if (cmd === 'help') return lines.concat(helpLines())
  if (cmd === 'task') return lines.concat(await handleTask(input, tokens, ctx))
  if (cmd === 'note') return lines.concat(await handleNote(input, tokens, ctx))
  if (cmd === 'clip') return lines.concat(await handleClip(tokens, ctx))
  if (cmd === 'folder') return lines.concat(await handleFolder(tokens, ctx))
  if (cmd === 'today') return lines.concat(await handleView(tokens, ctx))
  if (cmd === 'week') return lines.concat(await handleView(tokens, ctx))
  if (cmd === 'search') {
    const parsed = parseSearchCommand(input)
    return lines.concat(await runSearch(parsed.query, parsed.flags))
  }
  if (cmd === 'txtdoc') return lines.concat(await handleTxtdoc(input, tokens, ctx))

  // Doc editor commands (type in terminal input bar)
  const docApi = ctx.doc
  if (cmd === ':save') {
    if (!docApi?.activeDocId) return lines.concat(error('✗ error: no document open'))
    await docApi.save(false)
    return lines.concat(success(`✓ ${docApi.activeDocId} saved`))
  }
  if (cmd === ':discard') {
    if (!docApi?.activeDocId) return lines.concat(error('✗ error: no document open'))
    docApi.discard()
    return lines.concat(success('✓ changes discarded'))
  }
  if (cmd === ':close') {
    if (!docApi?.activeDocId) return lines.concat(error('✗ error: no document open'))
    if (docApi.hasUnsaved) {
      return lines.concat(error('✗ unsaved changes — :save or :discard first'))
    }
    docApi.close()
    return lines
  }

  return lines.concat(error('✗ unknown command — type help to see what’s available'))
}

