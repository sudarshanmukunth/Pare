import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, type SessionRow } from '../db/client'
import { Launcher } from './Launcher'
import { Taskbar } from './Taskbar'
import { WindowManager, type DesktopWindow } from './WindowManager'
import { DesktopTopBar } from './DesktopTopBar'
import { FileManagerApp } from './apps/FileManagerApp'
import { NotepadApp } from './apps/NotepadApp'
import { PluginStoreApp } from './apps/PluginStoreApp'
import { CalendarApp } from './apps/CalendarApp'
import { BrowserApp } from './apps/BrowserApp'
import { PareWallpaperLogo } from './PareWallpaperLogo'
import {
  boundsFromWindow,
  clampBounds,
  defaultBounds,
  loadWindowBounds,
  saveWindowBounds,
  type WindowBounds,
} from './desktopWindowMemory'

type AppDef = { id: string; title: string }

const APPS: AppDef[] = [
  { id: 'terminal', title: 'Pare Terminal' },
  { id: 'file-manager', title: 'File Manager' },
  { id: 'notepad', title: 'Notepad++' },
  { id: 'calendar', title: 'Calendar' },
  { id: 'browser', title: 'Browser' },
  { id: 'plugin-store', title: 'Plugin Store' },
]

function nextWindow(app: AppDef, n: number, bounds: WindowBounds, viewport: { w: number; h: number }): DesktopWindow {
  const b = clampBounds(bounds, viewport.w, viewport.h)
  const base: DesktopWindow = {
    id: `${app.id}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    appId: app.id,
    title: app.title,
    x: b.x,
    y: b.y,
    w: b.w,
    h: b.h,
    z: 10 + n,
    minimized: false,
    maximized: false,
    prevBounds: null,
  }
  if (b.maximized) {
    return {
      ...base,
      maximized: true,
      prevBounds: { x: b.x, y: b.y, w: b.w, h: b.h },
      x: 0,
      y: 0,
      w: viewport.w,
      h: viewport.h,
    }
  }
  return base
}

export function DesktopShell({
  terminalApp,
}: {
  terminalApp: ReactNode
}) {
  const HEADER_H = 32
  const TASKBAR_H = 40
  const [session, setSession] = useState<SessionRow | null>(null)
  const [showLauncher, setShowLauncher] = useState(false)
  const [windows, setWindows] = useState<DesktopWindow[]>([])
  const [openPathInNotepad, setOpenPathInNotepad] = useState<string | null>(null)
  const [mode, setMode] = useState<'login' | 'create'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight - (HEADER_H + TASKBAR_H) })
  const [fileManagerRefreshToken, setFileManagerRefreshToken] = useState(0)
  const [wallpaper, setWallpaper] = useState<'blue' | 'sunset' | 'matrix'>(() => {
    try {
      const raw = localStorage.getItem('pare:desktop:wallpaper:v1')
      return raw === 'sunset' || raw === 'matrix' ? raw : 'blue'
    } catch {
      return 'blue'
    }
  })
  const [desktopMenu, setDesktopMenu] = useState<{ x: number; y: number } | null>(null)
  const boundsMemory = useRef(loadWindowBounds())

  function rememberWindow(w: DesktopWindow) {
    boundsMemory.current = { ...boundsMemory.current, [w.appId]: boundsFromWindow(w) }
    saveWindowBounds(boundsMemory.current)
  }

  function updateWindow(id: string, updater: (w: DesktopWindow) => DesktopWindow) {
    setWindows((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w
        const next = updater(w)
        rememberWindow(next)
        return next
      }),
    )
  }

  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight - (HEADER_H + TASKBAR_H) })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [HEADER_H, TASKBAR_H])

  useEffect(() => {
    void api.auth.currentSession().then(setSession)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('pare:desktop:wallpaper:v1', wallpaper)
    } catch {
      // ignore
    }
  }, [wallpaper])

  const topZ = useMemo(() => windows.reduce((m, w) => Math.max(m, w.z), 0), [windows])

  function launch(appId: string) {
    const app = APPS.find((a) => a.id === appId)
    if (!app) return
    const saved = boundsMemory.current[appId] ?? defaultBounds(windows.length, appId)
    setWindows((prev) => [...prev, nextWindow(app, prev.length, saved, viewport)])
    setShowLauncher(false)
  }

  function focus(id: string) {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, z: topZ + 1, minimized: false } : w)))
  }

  function selectWindow(id: string) {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, z: topZ + 1, minimized: false } : w)),
    )
  }

  function closeWindow(id: string) {
    setWindows((prev) => {
      const target = prev.find((w) => w.id === id)
      if (target) rememberWindow(target)
      return prev.filter((w) => w.id !== id)
    })
  }

  const activeWindowId = useMemo(() => {
    if (!windows.length) return null
    return windows.reduce((best, w) => (w.z >= best.z ? w : best)).id
  }, [windows])

  function loginPane() {
    return (
      <div className="h-full flex items-center justify-center bg-bg">
        <div className="w-[460px] border border-[#2a2a2a] bg-[#111] p-4 text-sm">
          <div className="text-amber mb-2">Pare Desktop Login</div>
          <div className="text-muted mb-3">Local profiles with password hash auth</div>
          <div className="flex gap-2 mb-3">
            <button className={`border px-2 py-1 ${mode === 'login' ? 'border-amber' : 'border-[#2a2a2a]'}`} onClick={() => setMode('login')}>
              login
            </button>
            <button className={`border px-2 py-1 ${mode === 'create' ? 'border-amber' : 'border-[#2a2a2a]'}`} onClick={() => setMode('create')}>
              create user
            </button>
          </div>
          <div className="space-y-2">
            <input className="w-full bg-bg border border-[#2a2a2a] px-2 py-1" placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            <input className="w-full bg-bg border border-[#2a2a2a] px-2 py-1" type="password" placeholder="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            {mode === 'create' ? (
              <input className="w-full bg-bg border border-[#2a2a2a] px-2 py-1" placeholder="display name (optional)" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            ) : null}
          </div>
          {authError ? <div className="text-error mt-2">{authError}</div> : null}
          <div className="mt-3">
            {mode === 'login' ? (
              <button
                className="border border-[#2a2a2a] px-3 py-1"
                onClick={() =>
                  void api.auth.login({ username, password }).then((r) => {
                    if (!r.ok) return setAuthError(r.error)
                    setAuthError(null)
                    setSession(r.session)
                    const saved = boundsMemory.current[APPS[0].id] ?? defaultBounds(0)
                    setWindows([nextWindow(APPS[0], 0, saved, viewport)])
                  })
                }
              >
                login
              </button>
            ) : (
              <button
                className="border border-[#2a2a2a] px-3 py-1"
                onClick={() =>
                  void api.users.create({ username, password, displayName }).then((r) => {
                    if (!r.ok) return setAuthError(r.error)
                    setAuthError('created. switch to login.')
                    setMode('login')
                  })
                }
              >
                create profile
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (!session) return loginPane()

  function wallpaperClass() {
    if (wallpaper === 'sunset') return 'bg-[radial-gradient(circle_at_20%_20%,rgba(255,122,89,0.18),transparent_38%),radial-gradient(circle_at_80%_78%,rgba(255,179,0,0.14),transparent_40%),linear-gradient(180deg,#171127,#0a0a13)]'
    if (wallpaper === 'matrix') return 'bg-[radial-gradient(circle_at_20%_20%,rgba(0,255,136,0.12),transparent_38%),radial-gradient(circle_at_80%_78%,rgba(0,180,120,0.08),transparent_40%),linear-gradient(180deg,#08140f,#050907)]'
    return 'bg-[radial-gradient(circle_at_20%_20%,rgba(255,179,0,0.08),transparent_40%),radial-gradient(circle_at_80%_80%,rgba(255,255,255,0.03),transparent_40%)]'
  }

  async function createDesktopItem(kind: 'file' | 'folder') {
    if (kind === 'file') await api.fs.writeFile('New File.txt', '')
    else await api.fs.mkdir('New Folder')
    setFileManagerRefreshToken((x) => x + 1)
    setDesktopMenu(null)
  }

  return (
    <div
      className="h-full bg-[#0b1020] text-fg relative"
      onClick={() => setDesktopMenu(null)}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement
        const inWindow = target.closest('[data-desktop-window="true"]')
        if (inWindow) return
        e.preventDefault()
        setDesktopMenu({ x: e.clientX, y: e.clientY })
      }}
    >
      <DesktopTopBar />
      <div className="absolute inset-0 pointer-events-none">
        <div className={`absolute inset-0 ${wallpaperClass()}`} />
        {wallpaper === 'blue' ? (
          <div className="absolute inset-0 flex items-center justify-center" style={{ contain: 'strict' }}>
            <PareWallpaperLogo />
          </div>
        ) : null}
      </div>
      <div className="absolute left-0 right-0" style={{ top: HEADER_H, bottom: TASKBAR_H }}>
        <WindowManager
          windows={windows}
          onFocus={focus}
          onMove={(id, x, y) =>
            updateWindow(id, (w) => ({
              ...w,
              x: Math.max(0, Math.min(x, Math.max(0, viewport.w - w.w))),
              y: Math.max(0, Math.min(y, Math.max(0, viewport.h - w.h))),
            }))
          }
          onResize={(id, w, h) => updateWindow(id, (win) => ({ ...win, w, h }))}
          onMinimize={(id) => setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true } : w)))}
          onToggleMaximize={(id) =>
            updateWindow(id, (w) => {
              if (w.maximized) {
                const pb = w.prevBounds
                if (!pb) return { ...w, maximized: false }
                return { ...w, x: pb.x, y: pb.y, w: pb.w, h: pb.h, maximized: false, prevBounds: null }
              }
              return {
                ...w,
                prevBounds: { x: w.x, y: w.y, w: w.w, h: w.h },
                x: 0,
                y: 0,
                w: viewport.w,
                h: viewport.h,
                maximized: true,
              }
            })
          }
          onSnap={(id, mode) =>
            updateWindow(id, (w) => {
              const halfW = Math.floor(viewport.w / 2)
              const halfH = Math.floor(viewport.h / 2)
              const next = {
                left: { x: 0, y: 0, w: halfW, h: viewport.h },
                right: { x: halfW, y: 0, w: viewport.w - halfW, h: viewport.h },
                topLeft: { x: 0, y: 0, w: halfW, h: halfH },
                topRight: { x: halfW, y: 0, w: viewport.w - halfW, h: halfH },
                bottomLeft: { x: 0, y: halfH, w: halfW, h: viewport.h - halfH },
                bottomRight: { x: halfW, y: halfH, w: viewport.w - halfW, h: viewport.h - halfH },
              }[mode]
              return {
                ...w,
                prevBounds: { x: w.x, y: w.y, w: w.w, h: w.h },
                ...next,
                maximized: false,
                minimized: false,
              }
            })
          }
          onClose={closeWindow}
          viewportWidth={viewport.w}
          viewportHeight={viewport.h}
          viewportTopOffset={HEADER_H}
          renderWindow={(w) => {
            if (w.appId === 'terminal') return terminalApp
            if (w.appId === 'file-manager') {
              return (
                <FileManagerApp
                  refreshToken={fileManagerRefreshToken}
                  onOpenInNotepad={(path) => {
                    setOpenPathInNotepad(path)
                    const hasNotepad = windows.some((win) => win.appId === 'notepad')
                    if (!hasNotepad) launch('notepad')
                  }}
                />
              )
            }
            if (w.appId === 'notepad') return <NotepadApp openPath={openPathInNotepad} />
            if (w.appId === 'calendar') return <CalendarApp />
            if (w.appId === 'browser') return <BrowserApp />
            if (w.appId === 'plugin-store') return <PluginStoreApp />
            return <div className="p-3">app not found</div>
          }}
        />
      </div>

      {showLauncher ? (
        <div className="absolute left-2 z-[9999]" style={{ bottom: TASKBAR_H + 8 }}>
          <Launcher apps={APPS} onLaunch={launch} />
        </div>
      ) : null}

      {desktopMenu ? (
        <div
          className="absolute z-[12000] border border-[#2a2a2a] bg-[#111] text-xs"
          style={{ left: desktopMenu.x, top: desktopMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button className="block w-full text-left px-3 py-2 hover:bg-[#1a1a1a]" onClick={() => void createDesktopItem('file')}>
            New File
          </button>
          <button className="block w-full text-left px-3 py-2 hover:bg-[#1a1a1a]" onClick={() => void createDesktopItem('folder')}>
            New Folder
          </button>
          <div className="border-t border-[#2a2a2a]" />
          <button className="block w-full text-left px-3 py-2 hover:bg-[#1a1a1a]" onClick={() => setWallpaper('blue')}>
            Wallpaper: Blue
          </button>
          <button className="block w-full text-left px-3 py-2 hover:bg-[#1a1a1a]" onClick={() => setWallpaper('sunset')}>
            Wallpaper: Sunset
          </button>
          <button className="block w-full text-left px-3 py-2 hover:bg-[#1a1a1a]" onClick={() => setWallpaper('matrix')}>
            Wallpaper: Matrix
          </button>
        </div>
      ) : null}

      <div className="absolute left-0 right-0 bottom-0" style={{ height: TASKBAR_H }}>
        <Taskbar
          windows={windows.map((w) => ({
            id: w.id,
            appId: w.appId,
            title: w.title,
            minimized: w.minimized,
            active: w.id === activeWindowId,
          }))}
          onSelectWindow={selectWindow}
          onCloseWindow={closeWindow}
          onOpenLauncher={() => setShowLauncher((v) => !v)}
          username={session.displayName}
          onLogout={() =>
            void api.auth.logout().then(() => {
              setSession(null)
              setWindows([])
            })
          }
        />
      </div>
    </div>
  )
}

