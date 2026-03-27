import { format } from 'date-fns'
import { error, info, out, success } from './lines'
import type { TerminalLine } from './types'
import { firstDoubleQuoted } from './parse'
import type { Ctx } from './types'

export async function handleTxtdoc(rawInput: string, tokens: string[], ctx: Ctx): Promise<TerminalLine[]> {
  const sub = (tokens[1] ?? '').toLowerCase()
  const docApi = ctx?.doc

  if (!docApi) return [error('✗ error: txtdoc not available')]

  if (sub === 'list') {
    const docs: Array<{ id: string; title: string; updatedAt: Date }> = await docApi.listDocs()
    const lines: TerminalLine[] = [info('--- DOCS ---')]
    if (!docs.length) return lines.concat(out('  nothing here.'))

    for (const d of docs) {
      lines.push(out(`  ${d.id}     ${d.title}     updated: ${format(d.updatedAt, 'MMM d')}`))
    }
    return lines
  }

  if (sub === 'new') {
    const title = firstDoubleQuoted(rawInput)
    if (!title) return [error('✗ error: usage: txtdoc new "title"')]

    if (docApi.hasUnsaved && docApi.activeDocId) {
      return [error(`✗ unsaved changes in ${docApi.activeDocId} — :save or :discard first`)]
    }

    const id: string = await docApi.createAndOpen(title)
    return [success(`✓ created ${id}`)]
  }

  if (sub === 'open') {
    const id = tokens[2]
    if (!id) return [error('✗ error: usage: txtdoc open D001')]

    const target = String(id)
    if (docApi.hasUnsaved && docApi.activeDocId && target.toLowerCase() !== String(docApi.activeDocId).toLowerCase()) {
      return [error(`✗ unsaved changes in ${docApi.activeDocId} — :save or :discard first`)]
    }

    const ok = await docApi.openDoc(target)
    if (!ok) return [error(`✗ error: doc ${target} not found`)]

    // `docApi.activeDocId` is updated via React state, so it may still be `null`
    // immediately after calling `openDoc()` (e.g. when opening from `search`).
    return [success(`✓ opened ${target}`)]
  }

  return [error('✗ error: unknown txtdoc command')]
}

