import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../db/client'

type Tab = {
  id: string
  path: string | null
  label: string
  content: string
  saved: string
}

type FindPanel = 'find' | 'replace' | null

const LANG_BY_EXT: Record<string, string> = {
  ts: 'TypeScript',
  tsx: 'TypeScript React',
  js: 'JavaScript',
  jsx: 'JavaScript React',
  json: 'JSON',
  md: 'Markdown',
  css: 'CSS',
  html: 'HTML',
  py: 'Python',
  sh: 'Shell',
  txt: 'Plain Text',
}

function newTabId() {
  return `tab-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`
}

function fileName(path: string | null, label: string) {
  if (path) return path.split('/').pop() ?? path
  return label
}

function langFromPath(path: string | null): string {
  if (!path) return 'Plain Text'
  const dot = path.lastIndexOf('.')
  if (dot < 0) return 'Plain Text'
  return LANG_BY_EXT[path.slice(dot + 1).toLowerCase()] ?? 'Plain Text'
}

function btn(active = false) {
  return `border px-2 py-0.5 text-[11px] ${active ? 'border-amber text-amber' : 'border-[#2a2a2a] hover:border-amber/50'}`
}

function cursorPos(content: string, selectionStart: number) {
  const before = content.slice(0, selectionStart)
  const line = before.split('\n').length
  const col = (before.split('\n').pop()?.length ?? 0) + 1
  return { line, col }
}

export function NotepadApp({ openPath }: { openPath: string | null }) {
  const [tabs, setTabs] = useState<Tab[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [wordWrap, setWordWrap] = useState(true)
  const [findPanel, setFindPanel] = useState<FindPanel>(null)
  const [findQuery, setFindQuery] = useState('')
  const [replaceQuery, setReplaceQuery] = useState('')
  const [matchCase, setMatchCase] = useState(false)
  const [saveAsPath, setSaveAsPath] = useState('')
  const [showSaveAs, setShowSaveAs] = useState(false)
  const [showOpen, setShowOpen] = useState(false)
  const [openPathInput, setOpenPathInput] = useState('Documents/Untitled.txt')
  const [closeConfirm, setCloseConfirm] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [cursor, setCursor] = useState({ line: 1, col: 1 })

  const editorRef = useRef<HTMLTextAreaElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)
  const untitledCounter = useRef(1)

  const activeIndex = tabs.findIndex((t) => t.id === activeId)
  const current = activeIndex >= 0 ? tabs[activeIndex] : null
  const dirty = useMemo(() => !!current && current.content !== current.saved, [current])

  const lineCount = useMemo(() => (current?.content.split('\n').length ?? 1), [current?.content])
  const lineNumbers = useMemo(() => Array.from({ length: lineCount }, (_, i) => i + 1), [lineCount])

  const updateTab = useCallback((id: string, patch: Partial<Tab>) => {
    setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  }, [])

  const addTab = useCallback((tab: Tab) => {
    setTabs((prev) => [...prev, tab])
    setActiveId(tab.id)
  }, [])

  const openFile = useCallback(
    async (path: string) => {
      const existing = tabs.find((t) => t.path === path)
      if (existing) {
        setActiveId(existing.id)
        return
      }
      const content = await api.fs.readFile(path).catch(() => '')
      addTab({
        id: newTabId(),
        path,
        label: fileName(path, path),
        content,
        saved: content,
      })
    },
    [addTab, tabs],
  )

  const lastOpenedRef = useRef<string | null>(null)

  useEffect(() => {
    if (!openPath || openPath === lastOpenedRef.current) return
    lastOpenedRef.current = openPath
    let cancelled = false
    void (async () => {
      const existing = tabs.find((t) => t.path === openPath)
      if (existing) {
        if (!cancelled) setActiveId(existing.id)
        return
      }
      const content = await api.fs.readFile(openPath).catch(() => '')
      if (cancelled) return
      const tab: Tab = {
        id: newTabId(),
        path: openPath,
        label: fileName(openPath, openPath),
        content,
        saved: content,
      }
      setTabs((prev) => [...prev, tab])
      setActiveId(tab.id)
    })()
    return () => {
      cancelled = true
    }
  }, [openPath, tabs])

  function newUntitledTab() {
    const n = untitledCounter.current++
    addTab({
      id: newTabId(),
      path: null,
      label: `Untitled-${n}`,
      content: '',
      saved: '',
    })
  }

  async function saveTab(tab: Tab, pathOverride?: string) {
    const path = pathOverride ?? tab.path
    if (!path) {
      setSaveAsPath(tab.label.endsWith('.txt') ? tab.label : `${tab.label}.txt`)
      setShowSaveAs(true)
      return
    }
    await api.fs.writeFile(path, tab.content)
    updateTab(tab.id, { path, saved: tab.content, label: fileName(path, tab.label) })
    setStatusMsg(`saved ${path}`)
  }

  function requestCloseTab(id: string) {
    const tab = tabs.find((t) => t.id === id)
    if (tab && tab.content !== tab.saved) {
      setCloseConfirm(id)
      return
    }
    closeTab(id)
  }

  function closeTab(id: string) {
    const idx = tabs.findIndex((t) => t.id === id)
    const next = tabs.filter((t) => t.id !== id)
    setTabs(next)
    if (activeId === id) {
      const fallback = next[Math.min(idx, next.length - 1)]
      setActiveId(fallback?.id ?? null)
    }
  }

  function findNext(backward = false) {
    if (!current || !findQuery || !editorRef.current) return
    const content = current.content
    const hay = matchCase ? content : content.toLowerCase()
    const needle = matchCase ? findQuery : findQuery.toLowerCase()
    const start = backward ? editorRef.current.selectionStart - 1 : editorRef.current.selectionStart + 1
    let idx = backward ? hay.lastIndexOf(needle, start) : hay.indexOf(needle, start)
    if (idx < 0) idx = backward ? hay.lastIndexOf(needle) : hay.indexOf(needle)
    if (idx < 0) {
      setStatusMsg('no matches')
      return
    }
    editorRef.current.focus()
    editorRef.current.setSelectionRange(idx, idx + findQuery.length)
    setStatusMsg(`match at ${idx + 1}`)
  }

  function replaceOne() {
    if (!current || !findQuery || !editorRef.current) return
    const { selectionStart, selectionEnd } = editorRef.current
    const selected = current.content.slice(selectionStart, selectionEnd)
    const matches =
      matchCase ? selected === findQuery : selected.toLowerCase() === findQuery.toLowerCase()
    if (!matches) {
      findNext()
      return
    }
    const next =
      current.content.slice(0, selectionStart) + replaceQuery + current.content.slice(selectionEnd)
    updateTab(current.id, { content: next })
    setStatusMsg('replaced')
  }

  function replaceAll() {
    if (!current || !findQuery) return
    const re = new RegExp(findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), matchCase ? 'g' : 'gi')
    const next = current.content.replace(re, replaceQuery)
    const count = (current.content.match(re) ?? []).length
    updateTab(current.id, { content: next })
    setStatusMsg(`replaced ${count}`)
  }

  function syncGutterScroll() {
    if (gutterRef.current && editorRef.current) {
      gutterRef.current.scrollTop = editorRef.current.scrollTop
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      const key = e.key.toLowerCase()
      if (key === 's') {
        e.preventDefault()
        if (e.shiftKey && current) {
          setSaveAsPath(current.path ?? `${current.label}.txt`)
          setShowSaveAs(true)
        } else if (current) void saveTab(current)
      } else if (key === 'n') {
        e.preventDefault()
        newUntitledTab()
      } else if (key === 'w') {
        e.preventDefault()
        if (activeId) requestCloseTab(activeId)
      } else if (key === 'f') {
        e.preventDefault()
        setFindPanel('find')
      } else if (key === 'h') {
        e.preventDefault()
        setFindPanel('replace')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const sel = cursor

  return (
    <div className="h-full text-xs flex flex-col bg-[#0d0d0d] relative">
      <div className="flex items-center gap-1 px-2 py-1 border-b border-[#2a2a2a] bg-[#111] flex-wrap">
        <button type="button" className={btn()} onClick={newUntitledTab}>
          New
        </button>
        <button type="button" className={btn()} onClick={() => setShowOpen(true)}>
          Open
        </button>
        <button type="button" className={btn()} disabled={!current} onClick={() => current && void saveTab(current)}>
          Save
        </button>
        <button
          type="button"
          className={btn()}
          disabled={!current}
          onClick={() => {
            if (!current) return
            setSaveAsPath(current.path ?? `${current.label}.txt`)
            setShowSaveAs(true)
          }}
        >
          Save As
        </button>
        <div className="w-px h-4 bg-[#2a2a2a] mx-0.5" />
        <button type="button" className={btn(findPanel === 'find')} onClick={() => setFindPanel((p) => (p === 'find' ? null : 'find'))}>
          Find
        </button>
        <button type="button" className={btn(findPanel === 'replace')} onClick={() => setFindPanel((p) => (p === 'replace' ? null : 'replace'))}>
          Replace
        </button>
        <button type="button" className={btn(wordWrap)} onClick={() => setWordWrap((v) => !v)}>
          Wrap
        </button>
      </div>

      <div className="h-7 border-b border-[#2a2a2a] flex items-stretch overflow-x-auto bg-[#0f0f0f]">
        {tabs.length === 0 ? (
          <div className="px-3 flex items-center text-muted">No files open — New or Open a file</div>
        ) : (
          tabs.map((t) => {
            const isActive = t.id === activeId
            const isDirty = t.content !== t.saved
            return (
              <div
                key={t.id}
                className={`flex items-center shrink-0 border-r border-[#2a2a2a] ${isActive ? 'bg-[#1a1810] text-amber' : 'bg-[#111] hover:bg-[#1a1a1a]'}`}
              >
                <button type="button" className="px-2 py-1 max-w-[140px] truncate" onClick={() => setActiveId(t.id)}>
                  {t.label}
                  {isDirty ? '*' : ''}
                </button>
                <button type="button" className="px-1.5 py-1 hover:text-error" onClick={() => requestCloseTab(t.id)}>
                  ×
                </button>
              </div>
            )
          })
        )}
      </div>

      {findPanel ? (
        <div className="px-2 py-1.5 border-b border-[#2a2a2a] bg-[#141414] flex flex-wrap items-center gap-2">
          <input
            className="bg-bg border border-[#2a2a2a] px-2 py-1 w-40"
            placeholder="Find..."
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') findNext(e.shiftKey)
            }}
          />
          {findPanel === 'replace' ? (
            <input
              className="bg-bg border border-[#2a2a2a] px-2 py-1 w-40"
              placeholder="Replace with..."
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
            />
          ) : null}
          <label className="flex items-center gap-1 text-muted">
            <input type="checkbox" checked={matchCase} onChange={(e) => setMatchCase(e.target.checked)} />
            Match case
          </label>
          <button type="button" className={btn()} onClick={() => findNext(true)}>
            ↑ Prev
          </button>
          <button type="button" className={btn()} onClick={() => findNext(false)}>
            ↓ Next
          </button>
          {findPanel === 'replace' ? (
            <>
              <button type="button" className={btn()} onClick={replaceOne}>
                Replace
              </button>
              <button type="button" className={btn()} onClick={replaceAll}>
                Replace All
              </button>
            </>
          ) : null}
          <button type="button" className={btn()} onClick={() => setFindPanel(null)}>
            Close
          </button>
        </div>
      ) : null}

      <div className="flex-1 min-h-0 flex">
        <div
          ref={gutterRef}
          className="w-10 shrink-0 overflow-hidden bg-[#0a0a0a] border-r border-[#2a2a2a] text-right text-muted select-none py-2 pr-2 font-mono text-[11px] leading-[1.5]"
          aria-hidden
        >
          {lineNumbers.map((n) => (
            <div key={n}>{n}</div>
          ))}
        </div>
        <textarea
          ref={editorRef}
          className={`flex-1 bg-[#0d0d0d] text-fg p-2 resize-none outline-none font-mono text-[13px] leading-[1.5] ${wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'}`}
          spellCheck={false}
          wrap={wordWrap ? 'soft' : 'off'}
          value={current?.content ?? ''}
          placeholder="Start typing..."
          onScroll={syncGutterScroll}
          onSelect={(e) => setCursor(cursorPos(e.currentTarget.value, e.currentTarget.selectionStart))}
          onKeyUp={(e) => setCursor(cursorPos(e.currentTarget.value, e.currentTarget.selectionStart))}
          onClick={(e) => setCursor(cursorPos(e.currentTarget.value, e.currentTarget.selectionStart))}
          onChange={(e) => {
            if (!current) return
            updateTab(current.id, { content: e.target.value })
          }}
        />
      </div>

      <div className="h-6 border-t border-[#2a2a2a] bg-[#111] px-2 flex items-center justify-between text-[10px] text-muted">
        <span>
          Ln {sel.line}, Col {sel.col} · {lineCount} lines
          {current?.path ? ` · ${current.path}` : ''}
        </span>
        <span>
          {langFromPath(current?.path ?? null)} · UTF-8{dirty ? ' · modified' : ''}
          {statusMsg ? ` · ${statusMsg}` : ''}
        </span>
      </div>

      {showSaveAs ? (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowSaveAs(false)}>
          <div className="w-full max-w-md border border-[#2a2a2a] bg-[#111] p-3 space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="text-amber">Save As</div>
            <input
              className="w-full bg-bg border border-[#2a2a2a] px-2 py-1.5"
              value={saveAsPath}
              onChange={(e) => setSaveAsPath(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && current) {
                  void saveTab(current, saveAsPath.trim()).then(() => setShowSaveAs(false))
                }
              }}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className="border border-amber text-amber px-3 py-1"
                onClick={() => current && void saveTab(current, saveAsPath.trim()).then(() => setShowSaveAs(false))}
              >
                Save
              </button>
              <button type="button" className="border border-[#2a2a2a] px-3 py-1" onClick={() => setShowSaveAs(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {showOpen ? (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowOpen(false)}>
          <div className="w-full max-w-md border border-[#2a2a2a] bg-[#111] p-3 space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="text-amber">Open File</div>
            <input
              className="w-full bg-bg border border-[#2a2a2a] px-2 py-1.5"
              value={openPathInput}
              onChange={(e) => setOpenPathInput(e.target.value)}
              placeholder="Documents/notes.txt"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void openFile(openPathInput.trim()).then(() => setShowOpen(false))
                }
              }}
            />
            <div className="flex gap-2">
              <button
                type="button"
                className="border border-amber text-amber px-3 py-1"
                onClick={() => void openFile(openPathInput.trim()).then(() => setShowOpen(false))}
              >
                Open
              </button>
              <button type="button" className="border border-[#2a2a2a] px-3 py-1" onClick={() => setShowOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {closeConfirm ? (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setCloseConfirm(null)}>
          <div className="w-full max-w-sm border border-[#2a2a2a] bg-[#111] p-3 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="text-amber">Unsaved changes</div>
            <div className="text-muted">Close without saving?</div>
            <div className="flex gap-2">
              <button
                type="button"
                className="border border-error/50 text-error px-3 py-1"
                onClick={() => {
                  closeTab(closeConfirm)
                  setCloseConfirm(null)
                }}
              >
                Close
              </button>
              <button type="button" className="border border-[#2a2a2a] px-3 py-1" onClick={() => setCloseConfirm(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
