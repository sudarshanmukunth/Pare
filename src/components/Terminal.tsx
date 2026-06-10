import type { RefObject } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { handleCommand, helpLines, type Ctx, type TerminalLine } from '../commands'
import { InputBar } from './InputBar'
import { OutputLine } from './OutputLine'
import { getSplashLines, getSplashLoadingLines, getSplashErrorLines } from '../utils/splash'

const DEFAULT_TERMINAL_LINES_KEY = 'pare:terminalLines:v1'

function loadTerminalLines(storageKey: string): TerminalLine[] | null {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return null
    const lines: TerminalLine[] = []
    for (const x of parsed) {
      if (!x || typeof x !== 'object') continue
      const candidate = x as { id?: unknown; kind?: unknown; text?: unknown }
      if (typeof candidate.id !== 'string' || typeof candidate.kind !== 'string' || typeof candidate.text !== 'string') {
        continue
      }
      lines.push({ id: candidate.id, kind: candidate.kind as TerminalLine['kind'], text: candidate.text })
    }
    return lines
  } catch {
    return null
  }
}

export function Terminal({
  docContext,
  terminalInputRef,
  onRequestEditorFocus,
  startupStatus,
  storageKey = DEFAULT_TERMINAL_LINES_KEY,
  forceSplashOnMount = false,
}: {
  docContext?: Ctx['doc']
  terminalInputRef?: RefObject<HTMLInputElement | null>
  onRequestEditorFocus?: () => void
  startupStatus?: {
    loading: boolean
    error: string | null
    dbPath: string | null
    tasksPending: number
    notesSaved: number
  }
  storageKey?: string
  forceSplashOnMount?: boolean
}) {
  const initialSavedLines = useMemo(
    () => (forceSplashOnMount ? null : loadTerminalLines(storageKey)),
    [forceSplashOnMount, storageKey],
  )
  const [hasBootSavedLines] = useState(initialSavedLines !== null)
  const [input, setInput] = useState('')
  const [lines, setLines] = useState<TerminalLine[]>(() => initialSavedLines ?? [])
  const [searchSelection, setSearchSelection] = useState<{
    items: Array<{ type: 'doc' | 'folder'; value: string; lineId: string }>
    index: number
  } | null>(null)

  const fallbackInputRef = useRef<HTMLInputElement | null>(null)
  const inputRef = terminalInputRef ?? fallbackInputRef
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const ctx = useMemo(
    () => ({
      now: () => new Date(),
      doc: docContext,
    }),
    [docContext],
  )

  const autocompletePatterns = useMemo(() => {
    const patterns = new Set<string>()
    for (const l of helpLines()) {
      if (l.kind !== 'out') continue
      const t = l.text.trim()
      if (!t) continue
      const parts = t.split(/\s+/).filter(Boolean)
      const first = parts[0]
      if (!first) continue
      if (first === 'help') patterns.add('help')
      if (first.startsWith(':')) {
        patterns.add(first)
        continue
      }
      if (first === 'today' || first === 'week' || first === 'search') {
        patterns.add(first)
        continue
      }

      const second = parts[1]
      const allowedSecond = new Set(['add', 'list', 'done', 'delete', 'new', 'open'])
      if (second && allowedSecond.has(second)) patterns.add(`${first} ${second}`)
      else patterns.add(first)
    }

    // Always include top-level commands from help
    patterns.add('task')
    patterns.add('note')
    patterns.add('folder')
    patterns.add('txtdoc')
    patterns.add('help')
    patterns.add('today')
    patterns.add('week')
    patterns.add('search')
    patterns.add('clip')
    patterns.add('clip list')

    return Array.from(patterns)
  }, [])

  const ghost = useMemo(() => {
    const raw = input
    const typed = raw.trimEnd()
    if (!typed) return ''
    if (typed.includes('"')) return '' // don't attempt to complete quoted args yet
    const typedLower = typed.toLowerCase()
    const candidates = autocompletePatterns
      .filter((p) => p.toLowerCase().startsWith(typedLower))
      .sort((a, b) => a.length - b.length || a.localeCompare(b))

    const best = candidates[0]
    if (!best) return ''
    if (best.toLowerCase() === typedLower) return ''
    if (best.length <= typed.length) return ''
    return best.slice(typed.length)
  }, [input, autocompletePatterns])

  function onTab() {
    // If we have a valid ghost completion, accept it first (gmail-like),
    // otherwise Tab switches focus to the open editor.
    if (docContext?.activeDocId && onRequestEditorFocus && !ghost) {
      onRequestEditorFocus()
      return
    }
    const raw = input
    const typed = raw.trimEnd()
    if (!typed) return
    if (typed.includes('"')) return
    const typedLower = typed.toLowerCase()
    const candidates = autocompletePatterns
      .filter((p) => p.toLowerCase().startsWith(typedLower))
      .sort((a, b) => a.length - b.length || a.localeCompare(b))
    const best = candidates[0]
    if (!best) return
    if (best.toLowerCase() === typedLower) return
    setInput(best)
    queueMicrotask(() => inputRef.current?.focus())
  }

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [lines.length])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(lines))
    } catch {
      // ignore quota errors
    }
  }, [lines, storageKey])

  const displayLines = (() => {
    if (hasBootSavedLines || lines.length > 0) return lines
    if (startupStatus?.loading) return getSplashLoadingLines()
    if (startupStatus?.error) return getSplashErrorLines(startupStatus.error)
    return getSplashLines({
      tasksPending: startupStatus?.tasksPending ?? 0,
      notesSaved: startupStatus?.notesSaved ?? 0,
      dbPath: startupStatus?.dbPath ?? null,
    })
  })()

  const getFreshSplash = () => {
    if (startupStatus?.loading) return getSplashLoadingLines()
    if (startupStatus?.error) return getSplashErrorLines(startupStatus.error)
    return getSplashLines({
      tasksPending: startupStatus?.tasksPending ?? 0,
      notesSaved: startupStatus?.notesSaved ?? 0,
      dbPath: startupStatus?.dbPath ?? null,
    })
  }

  const appendLines = (next: TerminalLine[]) => {
    setLines((prev) => {
      const base = prev.length > 0 ? prev : displayLines
      return [...base, ...next]
    })
  }

  function extractSelectionFromOutput(nextLines: TerminalLine[]) {
    const items: Array<{ type: 'doc' | 'folder'; value: string; lineId: string }> = []
    for (const l of nextLines) {
      if (typeof l.id !== 'string') continue
      if (!l.id.startsWith('sel:')) continue
      const parts = l.id.split(':')
      if (parts.length < 4) continue
      const [, kind, , value] = parts
      if (kind === 'doc') items.push({ type: 'doc', value, lineId: l.id })
      if (kind === 'folder') items.push({ type: 'folder', value, lineId: l.id })
    }
    return items
  }

  async function openSelectedSearchItem() {
    if (!searchSelection) return
    const item = searchSelection.items[searchSelection.index]
    if (!item) return

    const cmd = item.type === 'doc' ? `txtdoc open ${item.value}` : `note list #${item.value}`
    const next = await handleCommand(cmd, ctx)
    if (!next.length) return

    appendLines(next)
    setSearchSelection(null)
    setInput('')
    queueMicrotask(() => inputRef.current?.focus())
  }

  function submitFromInput(submitted: string) {
    return (async () => {
      const trimmed = submitted.trim()
      const lower = trimmed.toLowerCase()
      if (lower === 'clear') {
        setLines(getFreshSplash())
        setSearchSelection(null)
        setInput('')
        queueMicrotask(() => inputRef.current?.focus())
        return
      }
      const isSearch = lower === 'search' || lower.startsWith('search ')

      const next = await handleCommand(submitted, ctx)
      if (!next.length) return

      if (isSearch) {
        const items = extractSelectionFromOutput(next)
        if (items.length) {
          appendLines(next)
          setSearchSelection({ items, index: 0 })
          setInput('')
          queueMicrotask(() => inputRef.current?.focus())
          return
        }
      } else {
        setSearchSelection(null)
      }

      appendLines(next)
      setInput('')
      queueMicrotask(() => inputRef.current?.focus())
    })()
  }

  async function submit() {
    return submitFromInput(input)
  }

  function onInputChange(next: string) {
    setInput(next)
  }

  function moveSelection(delta: number) {
    setSearchSelection((prev) => {
      if (!prev) return prev
      const len = prev.items.length
      if (!len) return prev
      let nextIndex = prev.index + delta
      if (nextIndex < 0) nextIndex = len - 1
      if (nextIndex > len - 1) nextIndex = 0
      if (nextIndex === prev.index) return prev
      return { ...prev, index: nextIndex }
    })
  }

  const selectedLineId = searchSelection ? searchSelection.items[searchSelection.index]?.lineId : null

  return (
    <div
      className="h-full flex flex-col"
      onMouseDown={() => queueMicrotask(() => inputRef.current?.focus())}
    >
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {displayLines.map((l) => (
          <OutputLine key={l.id} kind={l.kind} text={l.text} selected={l.id === selectedLineId} />
        ))}
      </div>
      <InputBar
        value={input}
        ghost={ghost || undefined}
        onChange={onInputChange}
        onSubmit={submit}
        onClearInput={() => setInput('')}
        onClearOutput={() => setLines([])}
        onBlur={() => inputRef.current?.blur()}
        onTab={onTab}
        selection={
          searchSelection
            ? {
                active: true,
                onPrev: () => moveSelection(-1),
                onNext: () => moveSelection(1),
                onEnter: () => void openSelectedSearchItem(),
              }
            : undefined
        }
        inputRef={inputRef}
      />
    </div>
  )
}

