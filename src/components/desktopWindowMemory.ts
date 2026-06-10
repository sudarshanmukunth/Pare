import type { DesktopWindow } from './WindowManager'

export type WindowBounds = {
  x: number
  y: number
  w: number
  h: number
  maximized?: boolean
}

const BOUNDS_KEY = 'pare:desktop:window-bounds:v1'

export function loadWindowBounds(): Record<string, WindowBounds> {
  try {
    const raw = localStorage.getItem(BOUNDS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, WindowBounds>
    return typeof parsed === 'object' && parsed ? parsed : {}
  } catch {
    return {}
  }
}

export function saveWindowBounds(map: Record<string, WindowBounds>) {
  try {
    localStorage.setItem(BOUNDS_KEY, JSON.stringify(map))
  } catch {
    // ignore
  }
}

export function boundsFromWindow(w: DesktopWindow): WindowBounds {
  if (w.maximized) {
    if (w.prevBounds) return { ...w.prevBounds, maximized: true }
    return { x: w.x, y: w.y, w: w.w, h: w.h, maximized: true }
  }
  return { x: w.x, y: w.y, w: w.w, h: w.h, maximized: false }
}

export function clampBounds(b: WindowBounds, viewportW: number, viewportH: number): WindowBounds {
  const w = Math.min(Math.max(b.w, 420), viewportW)
  const h = Math.min(Math.max(b.h, 260), viewportH)
  const x = Math.max(0, Math.min(b.x, Math.max(0, viewportW - w)))
  const y = Math.max(0, Math.min(b.y, Math.max(0, viewportH - h)))
  return { ...b, x, y, w, h }
}

export function defaultBounds(index: number, appId?: string): WindowBounds {
  if (appId === 'browser') {
    return { x: 48, y: 36, w: 960, h: 620, maximized: false }
  }
  return {
    x: 40 + (index % 5) * 24,
    y: 40 + (index % 5) * 20,
    w: 700,
    h: 430,
    maximized: false,
  }
}
