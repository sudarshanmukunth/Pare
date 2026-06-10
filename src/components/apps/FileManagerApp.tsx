import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, type FsEntryRow } from '../../db/client'
import { NameInputModal } from './NameInputModal'

type ViewMode = 'icons' | 'list'
type LocationId = 'home' | 'recents' | 'documents' | 'downloads'

type NavFrame = { location: LocationId; path: string }

const LOCATIONS: Array<{ id: LocationId; label: string; path: string }> = [
  { id: 'home', label: 'Home', path: '' },
  { id: 'recents', label: 'Recents', path: '' },
  { id: 'documents', label: 'Documents', path: 'Documents' },
  { id: 'downloads', label: 'Downloads', path: 'Downloads' },
]

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function parentPath(path: string): string {
  if (!path) return ''
  return path.split('/').slice(0, -1).join('/')
}

function FolderIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 28" fill="none" aria-hidden>
      <path d="M2 6C2 4.9 2.9 4 4 4H11L14 7H28C29.1 7 30 7.9 30 9V24C30 25.1 29.1 26 28 26H4C2.9 26 2 25.1 2 24V6Z" fill="#2a2418" stroke="#FFB300" strokeWidth="1.2" />
      <path d="M2 9H30V24C30 25.1 29.1 26 28 26H4C2.9 26 2 25.1 2 24V9Z" fill="#3d3420" />
      <path d="M4 4H11L14 7H28C29.1 7 30 7.9 30 9H2C2 7.5 2.8 6.2 4 4Z" fill="#FFB300" fillOpacity="0.85" />
    </svg>
  )
}

function FileIcon({ className = 'w-8 h-8', ext }: { className?: string; ext?: string }) {
  const label = ext && ext.length <= 4 ? ext.toUpperCase() : 'FILE'
  return (
    <svg className={className} viewBox="0 0 32 28" fill="none" aria-hidden>
      <path d="M8 2H20L26 8V26C26 27.1 25.1 28 24 28H8C6.9 28 6 27.1 6 26V4C6 2.9 6.9 2 8 2Z" fill="#161616" stroke="#555" strokeWidth="1.2" />
      <path d="M20 2V8H26" fill="#222" stroke="#555" strokeWidth="1.2" />
      <line x1="10" y1="14" x2="22" y2="14" stroke="#666" strokeWidth="1" />
      <line x1="10" y1="18" x2="20" y2="18" stroke="#666" strokeWidth="1" />
      <text x="16" y="24" textAnchor="middle" fill="#FFB300" fontSize="5" fontFamily="monospace">
        {label}
      </text>
    </svg>
  )
}

function LocationIcon({ kind }: { kind: LocationId }) {
  const cls = 'w-4 h-4 shrink-0'
  if (kind === 'recents') {
    return (
      <svg className={cls} viewBox="0 0 16 16" fill="none" aria-hidden>
        <circle cx="8" cy="8" r="6" stroke="#9aa0a6" strokeWidth="1.2" />
        <path d="M8 4V8L10.5 10" stroke="#FFB300" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'documents' || kind === 'downloads') {
    return <FolderIcon className={cls} />
  }
  return (
    <svg className={cls} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M2 4H6L7 5.5H14V13H2V4Z" fill="#2a2418" stroke="#FFB300" strokeWidth="1" />
    </svg>
  )
}

function fileExt(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1) : ''
}

function toolbarBtn(active = false) {
  return `border px-2 py-1 hover:border-amber disabled:opacity-40 disabled:cursor-not-allowed ${active ? 'border-amber text-amber' : 'border-[#2a2a2a]'}`
}

export function FileManagerApp({
  onOpenInNotepad,
  refreshToken,
}: {
  onOpenInNotepad: (path: string) => void
  refreshToken?: number
}) {
  const [location, setLocation] = useState<LocationId>('home')
  const [cwd, setCwd] = useState('')
  const [entries, setEntries] = useState<FsEntryRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [clip, setClip] = useState<{ mode: 'copy' | 'cut'; paths: string[] } | null>(null)
  const [undo, setUndo] = useState<(() => Promise<void>) | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('icons')
  const [nav, setNav] = useState<{ stack: NavFrame[]; index: number }>({ stack: [{ location: 'home', path: '' }], index: 0 })
  const [status, setStatus] = useState('')
  const [nameModal, setNameModal] = useState<{ kind: 'file' | 'folder'; suggested: string } | null>(null)

  const namesInCwd = useMemo(() => new Set(entries.map((e) => e.name)), [entries])
  const isRecents = location === 'recents'
  const canGoBack = nav.index > 0
  const canGoForward = nav.index < nav.stack.length - 1
  const canGoUp = !isRecents && !!cwd

  function join(base: string, name: string) {
    return base ? `${base}/${name}` : name
  }

  function uniqueName(baseName: string) {
    if (!namesInCwd.has(baseName)) return baseName
    const dot = baseName.lastIndexOf('.')
    const hasExt = dot > 0
    const stem = hasExt ? baseName.slice(0, dot) : baseName
    const ext = hasExt ? baseName.slice(dot) : ''
    let i = 1
    while (namesInCwd.has(`${stem} (${i})${ext}`)) i += 1
    return `${stem} (${i})${ext}`
  }

  const loadFolder = useCallback(async (pathArg: string) => {
    try {
      const rows = await api.fs.listDir(pathArg)
      setEntries(rows.filter((r) => !r.path.split('/').some((p) => p === '.pare_trash')))
      setSelected([])
      setError(null)
      setStatus(`${rows.length} item${rows.length === 1 ? '' : 's'}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'failed to list folder')
    }
  }, [])

  const loadRecents = useCallback(async () => {
    try {
      const rows = await api.fs.listRecent(60)
      setEntries(rows)
      setSelected([])
      setError(null)
      setStatus(`${rows.length} recent file${rows.length === 1 ? '' : 's'}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'failed to load recents')
    }
  }, [])

  const refresh = useCallback(async () => {
    if (location === 'recents') await loadRecents()
    else await loadFolder(cwd)
  }, [cwd, loadFolder, loadRecents, location])

  function pushHistory(frame: NavFrame) {
    setNav((prev) => {
      const trimmed = prev.stack.slice(0, prev.index + 1)
      const last = trimmed[trimmed.length - 1]
      if (last?.location === frame.location && last?.path === frame.path) return prev
      const stack = [...trimmed, frame]
      return { stack, index: stack.length - 1 }
    })
  }

  function navigateTo(loc: LocationId, path: string, push = true) {
    setLocation(loc)
    setCwd(path)
    if (push) pushHistory({ location: loc, path })
    if (loc === 'recents') void loadRecents()
    else void loadFolder(path)
  }

  function openEntry(entry: FsEntryRow) {
    if (entry.isDirectory) {
      const nextLoc: LocationId =
        entry.path === 'Documents' ? 'documents' : entry.path === 'Downloads' ? 'downloads' : location === 'recents' ? 'home' : location
      navigateTo(nextLoc, entry.path)
      return
    }
    onOpenInNotepad(entry.path)
  }

  useEffect(() => {
    void api.fs.ensureDefaults().then(() => loadFolder(''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (refreshToken === undefined) return
    void refresh()
  }, [refreshToken, refresh])

  function openCreateModal(kind: 'file' | 'folder') {
    if (isRecents) return
    setNameModal({ kind, suggested: uniqueName(kind === 'file' ? 'Untitled.txt' : 'New Folder') })
  }

  async function confirmCreate(name: string) {
    if (!nameModal) return
    const finalName = uniqueName(name.trim())
    const p = join(cwd, finalName)
    if (nameModal.kind === 'folder') {
      await api.fs.mkdir(p)
    } else {
      await api.fs.writeFile(p, '')
    }
    setUndo(() => async () => {
      await api.fs.delete(p)
      await refresh()
    })
    setStatus(`created ${nameModal.kind} ${finalName}`)
    await refresh()
    if (nameModal.kind === 'file') onOpenInNotepad(p)
  }

  async function createFolder() {
    openCreateModal('folder')
  }

  function createFile() {
    openCreateModal('file')
  }

  async function remove(path: string) {
    const trashRel = `.pare_trash/${Date.now()}-${path.split('/').pop() ?? 'item'}`
    await api.fs.move(path, trashRel)
    setUndo(() => async () => {
      await api.fs.move(trashRel, path)
      await refresh()
    })
    setStatus(`moved to trash`)
    await refresh()
  }

  async function removeSelected() {
    for (const p of selected) await remove(p)
    setSelected([])
  }

  async function pasteFromClipboard() {
    if (!clip?.paths.length || isRecents) return
    const created: string[] = []
    const movedBack: Array<{ from: string; to: string }> = []
    for (const src of clip.paths) {
      const name = src.split('/').pop() ?? 'item'
      const destName = uniqueName(name)
      const dest = join(cwd, destName)
      if (clip.mode === 'copy') {
        await api.fs.copy(src, dest)
        created.push(dest)
      } else {
        await api.fs.move(src, dest)
        movedBack.push({ from: dest, to: src })
      }
    }
    if (clip.mode === 'copy') {
      setUndo(() => async () => {
        for (const p of created) await api.fs.delete(p)
        await refresh()
      })
    } else {
      setUndo(() => async () => {
        for (const m of movedBack) await api.fs.move(m.from, m.to)
        await refresh()
      })
      setClip(null)
    }
    setStatus(`pasted ${clip.paths.length} item${clip.paths.length === 1 ? '' : 's'}`)
    await refresh()
  }

  async function runUndo() {
    if (!undo) return
    const op = undo
    setUndo(null)
    await op()
    setStatus('undone')
  }

  function goBack() {
    if (!canGoBack) return
    const nextIndex = nav.index - 1
    const frame = nav.stack[nextIndex]
    setNav((prev) => ({ ...prev, index: nextIndex }))
    setLocation(frame.location)
    setCwd(frame.path)
    if (frame.location === 'recents') void loadRecents()
    else void loadFolder(frame.path)
  }

  function goForward() {
    if (!canGoForward) return
    const nextIndex = nav.index + 1
    const frame = nav.stack[nextIndex]
    setNav((prev) => ({ ...prev, index: nextIndex }))
    setLocation(frame.location)
    setCwd(frame.path)
    if (frame.location === 'recents') void loadRecents()
    else void loadFolder(frame.path)
  }

  function goUp() {
    if (!canGoUp) return
    const next = parentPath(cwd)
    const nextLoc: LocationId = next === 'Documents' ? 'documents' : next === 'Downloads' ? 'downloads' : next ? 'home' : 'home'
    navigateTo(nextLoc, next)
  }

  function selectPath(path: string, additive: boolean) {
    setSelected((prev) => {
      if (additive) return prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
      return [path]
    })
  }

  async function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const mod = e.ctrlKey || e.metaKey
    if (!mod) return
    const key = e.key.toLowerCase()
    if (key === 'a') {
      e.preventDefault()
      setSelected(entries.map((x) => x.path))
      return
    }
    if (key === 'c') {
      e.preventDefault()
      if (selected.length) setClip({ mode: 'copy', paths: [...selected] })
      return
    }
    if (key === 'x') {
      e.preventDefault()
      if (selected.length) setClip({ mode: 'cut', paths: [...selected] })
      return
    }
    if (key === 'v') {
      e.preventDefault()
      await pasteFromClipboard()
      return
    }
    if (key === 'z') {
      e.preventDefault()
      await runUndo()
    }
  }

  const breadcrumbs = useMemo(() => {
    if (isRecents) return [{ label: 'Recents', path: '', loc: 'recents' as LocationId }]
    if (!cwd) return [{ label: 'Home', path: '', loc: 'home' as LocationId }]
    const parts = cwd.split('/')
    const crumbs: Array<{ label: string; path: string; loc: LocationId }> = [{ label: 'Home', path: '', loc: 'home' }]
    let acc = ''
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part
      const loc: LocationId = acc === 'Documents' ? 'documents' : acc === 'Downloads' ? 'downloads' : 'home'
      crumbs.push({ label: part, path: acc, loc })
    }
    return crumbs
  }, [cwd, isRecents])

  function isLocationActive(loc: (typeof LOCATIONS)[number]): boolean {
    if (loc.id === 'recents') return location === 'recents'
    if (loc.id === 'documents') return cwd === 'Documents' || cwd.startsWith('Documents/')
    if (loc.id === 'downloads') return cwd === 'Downloads' || cwd.startsWith('Downloads/')
    return location === 'home' && !isRecents && cwd !== 'Documents' && !cwd.startsWith('Documents/') && cwd !== 'Downloads' && !cwd.startsWith('Downloads/')
  }

  const sortedEntries = useMemo(() => {
    if (isRecents) return entries
    return [...entries].sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name))
  }, [entries, isRecents])

  return (
    <div className="h-full text-xs flex flex-col bg-bg relative" tabIndex={0} onKeyDown={(e) => void onKeyDown(e)}>
      <div className="flex flex-1 min-h-0">
        <aside className="w-36 shrink-0 border-r border-[#2a2a2a] bg-[#0a0a0a] flex flex-col">
          <div className="px-2 py-2 text-muted border-b border-[#2a2a2a]">Locations</div>
          <nav className="flex-1 overflow-auto p-1 space-y-0.5">
            {LOCATIONS.map((loc) => (
              <button
                key={loc.id}
                type="button"
                className={`w-full flex items-center gap-2 px-2 py-1.5 text-left hover:bg-[#1a1a1a] ${isLocationActive(loc) ? 'text-amber bg-[#1a1810] border-l-2 border-amber' : 'text-fg border-l-2 border-transparent'}`}
                onClick={() => {
                  if (loc.id === 'recents') navigateTo('recents', '')
                  else navigateTo(loc.id, loc.path)
                }}
              >
                <LocationIcon kind={loc.id} />
                <span>{loc.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center gap-1 px-2 py-1.5 border-b border-[#2a2a2a] bg-[#111] flex-wrap">
            <button type="button" className={toolbarBtn()} disabled={!canGoBack} onClick={goBack} title="Back">
              ←
            </button>
            <button type="button" className={toolbarBtn()} disabled={!canGoForward} onClick={goForward} title="Forward">
              →
            </button>
            <button type="button" className={toolbarBtn()} disabled={!canGoUp} onClick={goUp} title="Up">
              ↑
            </button>
            <div className="w-px h-5 bg-[#2a2a2a] mx-1" />
            {!isRecents ? (
              <>
                <button type="button" className={toolbarBtn()} onClick={() => createFolder()}>
                  + New Folder
                </button>
                <button type="button" className={toolbarBtn()} onClick={() => createFile()}>
                  + New File
                </button>
              </>
            ) : null}
            {selected.length && !isRecents ? (
              <button type="button" className={`${toolbarBtn()} text-error border-error/40`} onClick={() => void removeSelected()}>
                Delete ({selected.length})
              </button>
            ) : null}
            {clip && !isRecents ? (
              <button type="button" className={toolbarBtn()} onClick={() => void pasteFromClipboard()}>
                Paste
              </button>
            ) : null}
            <div className="flex-1" />
            <button type="button" className={toolbarBtn(viewMode === 'icons')} onClick={() => setViewMode('icons')} title="Icon view">
              ⊞
            </button>
            <button type="button" className={toolbarBtn(viewMode === 'list')} onClick={() => setViewMode('list')} title="List view">
              ☰
            </button>
            <button type="button" className={toolbarBtn()} onClick={() => void refresh()} title="Refresh">
              ↻
            </button>
          </div>

          <div className="flex items-center gap-1 px-2 py-1 border-b border-[#2a2a2a] text-muted overflow-x-auto whitespace-nowrap">
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.path + crumb.label} className="flex items-center gap-1">
                {i > 0 ? <span className="text-[#444]">/</span> : null}
                <button
                  type="button"
                  className={`hover:text-amber ${i === breadcrumbs.length - 1 ? 'text-amber' : ''}`}
                  onClick={() => navigateTo(crumb.loc, crumb.path)}
                >
                  {crumb.label}
                </button>
              </span>
            ))}
          </div>

          {error ? <div className="px-2 py-1 text-error border-b border-[#2a2a2a]">{error}</div> : null}

          <div className="flex-1 overflow-auto p-2">
            {sortedEntries.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-muted gap-2">
                <FolderIcon className="w-12 h-12 opacity-40" />
                <span>{isRecents ? 'No recent files' : 'This folder is empty'}</span>
                {!isRecents ? (
                  <div className="flex gap-2">
                    <button type="button" className={toolbarBtn()} onClick={() => createFolder()}>
                      + New Folder
                    </button>
                    <button type="button" className={toolbarBtn()} onClick={() => createFile()}>
                      + New File
                    </button>
                  </div>
                ) : null}
              </div>
            ) : viewMode === 'icons' ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
                {sortedEntries.map((e) => {
                  const isSelected = selected.includes(e.path)
                  return (
                    <button
                      key={e.path}
                      type="button"
                      className={`flex flex-col items-center gap-1 p-2 rounded border text-center min-h-[88px] hover:bg-[#1a1a1a] ${isSelected ? 'border-amber bg-[#1a1810]' : 'border-transparent'}`}
                      onClick={(ev) => selectPath(e.path, ev.metaKey || ev.ctrlKey)}
                      onDoubleClick={() => openEntry(e)}
                    >
                      {e.isDirectory ? <FolderIcon /> : <FileIcon ext={fileExt(e.name)} />}
                      <span className="w-full truncate text-[11px] leading-tight">{e.name}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <table className="w-full border-collapse">
                <thead>
                  <tr className="text-muted text-left border-b border-[#2a2a2a]">
                    <th className="py-1 pr-2 font-normal w-8" />
                    <th className="py-1 pr-2 font-normal">Name</th>
                    {isRecents ? <th className="py-1 pr-2 font-normal">Location</th> : null}
                    <th className="py-1 pr-2 font-normal w-36">Modified</th>
                    <th className="py-1 font-normal w-20 text-right">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedEntries.map((e) => {
                    const isSelected = selected.includes(e.path)
                    const parent = parentPath(e.path)
                    return (
                      <tr
                        key={e.path}
                        className={`border-b border-[#1a1a1a] hover:bg-[#141414] cursor-pointer ${isSelected ? 'bg-[#1a1810] text-amber' : ''}`}
                        onClick={(ev) => selectPath(e.path, ev.metaKey || ev.ctrlKey)}
                        onDoubleClick={() => openEntry(e)}
                      >
                        <td className="py-1 pr-2 align-middle">
                          {e.isDirectory ? <FolderIcon className="w-5 h-5" /> : <FileIcon className="w-5 h-5" ext={fileExt(e.name)} />}
                        </td>
                        <td className="py-1 pr-2 align-middle">{e.name}</td>
                        {isRecents ? <td className="py-1 pr-2 align-middle text-muted">{parent || '/'}</td> : null}
                        <td className="py-1 pr-2 align-middle text-muted">{formatDate(e.mtime)}</td>
                        <td className="py-1 align-middle text-right text-muted">{e.isDirectory ? '—' : formatSize(e.size)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="px-2 py-1 border-t border-[#2a2a2a] text-muted flex items-center justify-between gap-2">
            <span>{status}</span>
            <span className="hidden sm:inline">
              {navigator.platform.toLowerCase().includes('mac') ? 'Cmd' : 'Ctrl'}+A/C/X/V/Z · double-click to open
            </span>
          </div>
        </div>
      </div>
      {nameModal ? (
        <NameInputModal
          title={nameModal.kind === 'file' ? 'New File' : 'New Folder'}
          label={nameModal.kind === 'file' ? 'File name' : 'Folder name'}
          initial={nameModal.suggested}
          onClose={() => setNameModal(null)}
          onConfirm={confirmCreate}
        />
      ) : null}
    </div>
  )
}
