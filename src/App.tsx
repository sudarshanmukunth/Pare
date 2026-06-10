import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Terminal } from './components/Terminal'
import { DocEditor } from './components/DocEditor'
import { SplitView } from './components/SplitView'
import { BootAnimation } from './components/BootAnimation'
import { DesktopShell } from './components/DesktopShell'
import { addDoc, getAllDocs, getDoc as getDocById, updateDoc } from './db/docs'
import { getAllTasks } from './db/tasks'
import { listNotes } from './store/notes'
import { getDbPath } from './db/client'
import type { Doc } from './types'

export default function App() {
  // Clean slate: wipe legacy localStorage-backed data stores once.
  // Keep UI-only buffers (terminal chat + txtdoc draft UI) intact.
  const RESET_MARKER = 'pare:localReset:v1'
  try {
    const done = localStorage.getItem(RESET_MARKER) === '1'
    if (!done) {
      localStorage.removeItem('pare:v1') // tasks (and legacy notes)
      localStorage.removeItem('pare:docs') // txtdoc docs
      localStorage.removeItem('tsk:history') // command history for input suggestions
      localStorage.setItem(RESET_MARKER, '1')
    }
  } catch {
    // ignore (e.g. storage disabled)
  }

  const terminalInputRef = useRef<HTMLInputElement | null>(null)
  const editorTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  const DOC_UI_KEY = 'pare:txtdoc:ui:v1'
  function loadDocUi(): { openDocId: string | null; draftContent: string; hasDraft: boolean } {
    try {
      const raw = localStorage.getItem(DOC_UI_KEY)
      if (!raw) return { openDocId: null, draftContent: '', hasDraft: false }
      const parsed = JSON.parse(raw) as unknown
      const p = (parsed && typeof parsed === 'object' ? parsed : null) as { openDocId?: unknown; draftContent?: unknown } | null
      const openDocId = typeof p?.openDocId === 'string' ? p.openDocId : null
      const draftContent = typeof p?.draftContent === 'string' ? p.draftContent : ''
      const hasDraft = typeof p?.draftContent === 'string'
      return { openDocId, draftContent, hasDraft }
    } catch {
      return { openDocId: null, draftContent: '', hasDraft: false }
    }
  }

  const initialDocUi = loadDocUi()
  const [openDocId, setOpenDocId] = useState<string | null>(initialDocUi.openDocId)
  const [draftContent, setDraftContent] = useState<string>(initialDocUi.draftContent)
  const [savedContent, setSavedContent] = useState<string>('')
  const [openDoc, setOpenDoc] = useState<Doc | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)
  const [showBootAnimation, setShowBootAnimation] = useState(true)
  const [initError, setInitError] = useState<string | null>(null)
  const [startupMeta, setStartupMeta] = useState<{ dbPath: string; tasksPending: number; notesSaved: number } | null>(null)
  const didHydrateSavedRef = useRef(false)
  const hasPersistedDraftRef = useRef(initialDocUi.hasDraft)

  const dirty = openDocId ? draftContent !== savedContent : false

  useEffect(() => {
    const t = setTimeout(() => setShowBootAnimation(false), 1500)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [dbPath, tasks, notes] = await Promise.all([getDbPath(), getAllTasks(), listNotes()])
        if (cancelled) return
        setStartupMeta({
          dbPath,
          tasksPending: tasks.filter((t) => !t.done).length,
          notesSaved: notes.length,
        })
        setInitError(null)
      } catch {
        if (cancelled) return
        setInitError('could not load database')
      } finally {
        if (!cancelled) setIsInitializing(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (!openDocId) {
        setOpenDoc(null)
        return
      }
      const d = await getDocById(openDocId)
      if (cancelled) return
      if (!d) {
        setOpenDocId(null)
        setOpenDoc(null)
        return
      }
      setOpenDoc(d)
      setSavedContent(d.content)
      if (!didHydrateSavedRef.current) {
        didHydrateSavedRef.current = true
        if (!hasPersistedDraftRef.current) setDraftContent(d.content)
        return
      }
      setDraftContent(d.content)
    })()
    return () => {
      cancelled = true
    }
  }, [openDocId])

  useEffect(() => {
    try {
      if (!openDocId) {
        localStorage.removeItem(DOC_UI_KEY)
        return
      }
      localStorage.setItem(DOC_UI_KEY, JSON.stringify({ openDocId, draftContent }))
    } catch {
      // ignore
    }
  }, [DOC_UI_KEY, openDocId, draftContent])

  const saveContent = useCallback(
    async (content: string) => {
      if (!openDocId) return
      await updateDoc(openDocId, { content })
      const refreshed = await getDocById(openDocId)
      if (!refreshed) return
      setOpenDoc(refreshed)
      setSavedContent(refreshed.content)
    },
    [openDocId],
  )

  const docContext = useMemo(() => {
    return {
      activeDocId: openDocId,
      hasUnsaved: dirty,
      listDocs: async () => getAllDocs(),
      createAndOpen: async (title: string) => {
        const existing = await getAllDocs()
        const next = existing.reduce((m, d) => Math.max(m, Number(String(d.id).replace(/^D/i, '')) || 0), 0) + 1
        const id = `D${String(next).padStart(3, '0')}`
        const now = new Date()
        const created: Doc = { id, title, content: '', createdAt: now, updatedAt: now }
        await addDoc(created)
        setOpenDocId(created.id)
        setOpenDoc(created)
        setDraftContent(created.content)
        setSavedContent(created.content)
        return created.id
      },
      openDoc: async (id: string) => {
        const existing = await getDocById(id)
        if (!existing) return false
        setOpenDocId(existing.id)
        setOpenDoc(existing)
        setDraftContent(existing.content)
        setSavedContent(existing.content)
        return true
      },
      save: async (_silent: boolean) => {
        void _silent
        await saveContent(draftContent)
      },
      discard: () => setDraftContent(savedContent),
      close: () => {
        setOpenDocId(null)
        setOpenDoc(null)
      },
    }
  }, [dirty, draftContent, openDocId, savedContent, saveContent])

  const terminal = (
    <Terminal
      docContext={docContext}
      terminalInputRef={terminalInputRef}
      onRequestEditorFocus={() => editorTextareaRef.current?.focus()}
      storageKey="pare:terminalLines:desktop:v1"
      startupStatus={{
        loading: isInitializing,
        error: initError,
        dbPath: startupMeta?.dbPath ?? null,
        tasksPending: startupMeta?.tasksPending ?? 0,
        notesSaved: startupMeta?.notesSaved ?? 0,
      }}
    />
  )
  if (showBootAnimation) {
    return <BootAnimation />
  }

  const terminalWorkspace = (
    <SplitView
      terminal={terminal}
      editor={
        openDocId && openDoc ? (
          <DocEditor
            doc={openDoc}
            content={draftContent}
            dirty={dirty}
            onContentChange={setDraftContent}
            onAutoSave={saveContent}
            textareaRef={editorTextareaRef}
            onRequestTerminalFocus={() => terminalInputRef.current?.focus()}
          />
        ) : null
      }
    />
  )

  return (
    <div className="h-full">
      <DesktopShell terminalApp={terminalWorkspace} />
    </div>
  )
}
