import { memo, useRef, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'

export type DesktopWindow = {
  id: string
  appId: string
  title: string
  x: number
  y: number
  w: number
  h: number
  z: number
  minimized: boolean
  maximized?: boolean
  prevBounds?: { x: number; y: number; w: number; h: number } | null
}

const WindowBody = memo(function WindowBody({ children }: { children: ReactNode }) {
  return <div className="h-[calc(100%-2rem)] overflow-hidden">{children}</div>
})

export function WindowManager({
  windows,
  onFocus,
  onMove,
  onMinimize,
  onResize,
  onToggleMaximize,
  onSnap,
  onClose,
  renderWindow,
  viewportWidth,
  viewportHeight,
  viewportTopOffset = 0,
}: {
  windows: DesktopWindow[]
  onFocus: (id: string) => void
  onMove: (id: string, x: number, y: number) => void
  onResize: (id: string, w: number, h: number) => void
  onMinimize: (id: string) => void
  onToggleMaximize: (id: string) => void
  onSnap: (id: string, mode: 'left' | 'right' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight') => void
  onClose: (id: string) => void
  renderWindow: (w: DesktopWindow) => ReactNode
  viewportWidth: number
  viewportHeight: number
  viewportTopOffset?: number
}) {
  const dragRef = useRef<{ id: string; dx: number; dy: number; w: number; h: number } | null>(null)
  const resizeRef = useRef<{ id: string; sx: number; sy: number; sw: number; sh: number } | null>(null)
  const frameRefs = useRef(new Map<string, HTMLDivElement>())
  const SNAP_EDGE_PX = 24

  function clampPosition(x: number, y: number, w: number, h: number) {
    return {
      x: Math.max(0, Math.min(x, Math.max(0, viewportWidth - w))),
      y: Math.max(0, Math.min(y, Math.max(0, viewportHeight - h))),
    }
  }

  function setFramePosition(id: string, x: number, y: number) {
    const el = frameRefs.current.get(id)
    if (!el) return
    el.style.left = `${x}px`
    el.style.top = `${y}px`
  }

  function setFrameSize(id: string, w: number, h: number) {
    const el = frameRefs.current.get(id)
    if (!el) return
    el.style.width = `${w}px`
    el.style.height = `${h}px`
  }

  function onHeaderMouseDown(e: ReactMouseEvent, w: DesktopWindow) {
    if (w.maximized) return
    dragRef.current = { id: w.id, dx: e.clientX - w.x, dy: e.clientY - w.y, w: w.w, h: w.h }
    onFocus(w.id)
    const el = frameRefs.current.get(w.id)
    if (el) el.style.willChange = 'left, top'

    const onMoveDoc = (ev: MouseEvent) => {
      const d = dragRef.current
      if (!d || d.id !== w.id) return
      const next = clampPosition(ev.clientX - d.dx, ev.clientY - d.dy, d.w, d.h)
      setFramePosition(w.id, next.x, next.y)
    }

    const onUp = (ev: MouseEvent) => {
      const d = dragRef.current
      if (d && d.id === w.id) {
        const next = clampPosition(ev.clientX - d.dx, ev.clientY - d.dy, d.w, d.h)
        onMove(w.id, next.x, next.y)
      }

      const x = ev.clientX
      const y = ev.clientY - viewportTopOffset
      const nearLeft = x <= SNAP_EDGE_PX
      const nearRight = x >= viewportWidth - SNAP_EDGE_PX
      const nearTop = y <= SNAP_EDGE_PX
      const nearBottom = y >= viewportHeight - SNAP_EDGE_PX

      if (nearTop && nearLeft) onSnap(w.id, 'topLeft')
      else if (nearTop && nearRight) onSnap(w.id, 'topRight')
      else if (nearBottom && nearLeft) onSnap(w.id, 'bottomLeft')
      else if (nearBottom && nearRight) onSnap(w.id, 'bottomRight')
      else if (nearLeft) onSnap(w.id, 'left')
      else if (nearRight) onSnap(w.id, 'right')

      if (el) el.style.willChange = ''
      dragRef.current = null
      window.removeEventListener('mousemove', onMoveDoc)
      window.removeEventListener('mouseup', onUp)
    }

    window.addEventListener('mousemove', onMoveDoc)
    window.addEventListener('mouseup', onUp)
  }

  function onResizeMouseDown(e: ReactMouseEvent, w: DesktopWindow) {
    e.preventDefault()
    e.stopPropagation()
    if (w.maximized) return
    resizeRef.current = { id: w.id, sx: e.clientX, sy: e.clientY, sw: w.w, sh: w.h }
    onFocus(w.id)
    const el = frameRefs.current.get(w.id)
    if (el) el.style.willChange = 'width, height'

    const onMoveDoc = (ev: MouseEvent) => {
      const d = resizeRef.current
      if (!d || d.id !== w.id) return
      const nextW = Math.max(420, d.sw + (ev.clientX - d.sx))
      const nextH = Math.max(260, d.sh + (ev.clientY - d.sy))
      setFrameSize(w.id, nextW, nextH)
    }

    const onUp = (ev: MouseEvent) => {
      const d = resizeRef.current
      if (d && d.id === w.id) {
        const nextW = Math.max(420, d.sw + (ev.clientX - d.sx))
        const nextH = Math.max(260, d.sh + (ev.clientY - d.sy))
        onResize(w.id, nextW, nextH)
      }
      if (el) el.style.willChange = ''
      resizeRef.current = null
      window.removeEventListener('mousemove', onMoveDoc)
      window.removeEventListener('mouseup', onUp)
    }

    window.addEventListener('mousemove', onMoveDoc)
    window.addEventListener('mouseup', onUp)
  }

  return (
    <div className="absolute inset-0 z-10">
      {windows
        .filter((w) => !w.minimized)
        .sort((a, b) => a.z - b.z)
        .map((w) => (
          <div
            key={w.id}
            ref={(node) => {
              if (node) frameRefs.current.set(w.id, node)
              else frameRefs.current.delete(w.id)
            }}
            data-desktop-window="true"
            className="absolute border border-[#2a2a2a] bg-[#0f0f0f] shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
            style={{ left: w.x, top: w.y, width: w.w, height: w.h, zIndex: w.z }}
            onMouseDown={() => onFocus(w.id)}
          >
            <div
              className="h-8 px-2 flex items-center justify-between border-b border-[#2a2a2a] cursor-move bg-[#151515] text-xs"
              onMouseDown={(e) => onHeaderMouseDown(e, w)}
            >
              <span>{w.title}</span>
              <div className="flex gap-1">
                <button className="px-2 border border-[#2a2a2a]" onClick={(e) => { e.stopPropagation(); onToggleMaximize(w.id) }}>
                  {w.maximized ? '▢' : '▣'}
                </button>
                <button className="px-2 border border-[#2a2a2a]" onClick={(e) => { e.stopPropagation(); onMinimize(w.id) }}>
                  _
                </button>
                <button className="px-2 border border-[#2a2a2a]" onClick={(e) => { e.stopPropagation(); onClose(w.id) }}>
                  x
                </button>
              </div>
            </div>
            <WindowBody>{renderWindow(w)}</WindowBody>
            {!w.maximized ? (
              <div
                className="absolute right-0 bottom-0 w-3 h-3 cursor-se-resize"
                onMouseDown={(e) => onResizeMouseDown(e, w)}
              />
            ) : null}
          </div>
        ))}
    </div>
  )
}
