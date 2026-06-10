import type { ReactNode } from 'react'

const ICONS: Record<string, ReactNode> = {
  terminal: (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" aria-hidden>
      <rect x="1" y="2" width="14" height="12" rx="1" stroke="currentColor" strokeWidth="1.2" />
      <path d="M4 6L6.5 8L4 10" stroke="#FFB300" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 10H11" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  ),
  'file-manager': (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" aria-hidden>
      <path d="M2 4H6L7.5 6H14V13H2V4Z" fill="#2a2418" stroke="#FFB300" strokeWidth="1" />
    </svg>
  ),
  notepad: (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" aria-hidden>
      <path d="M4 1H10L13 4V15H4V1Z" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10 1V4H13" stroke="currentColor" strokeWidth="1.2" />
      <line x1="6" y1="7" x2="11" y2="7" stroke="#FFB300" strokeWidth="1" />
      <line x1="6" y1="10" x2="10" y2="10" stroke="#666" strokeWidth="1" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" aria-hidden>
      <rect x="2" y="3" width="12" height="11" rx="1" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2 6H14" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5 1V4M11 1V4" stroke="#FFB300" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="5" y="8" width="2" height="2" fill="#FFB300" />
    </svg>
  ),
  'plugin-store': (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" aria-hidden>
      <path d="M8 1L9.8 5.5H14.5L10.8 8.2L12.2 13L8 10.2L3.8 13L5.2 8.2L1.5 5.5H6.2L8 1Z" stroke="#FFB300" strokeWidth="1" fill="rgba(255,179,0,0.15)" />
    </svg>
  ),
  browser: (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2" />
      <path d="M2.5 8h11M8 2.5c1.8 1.5 2.8 3.4 2.8 5.5S9.8 11.5 8 13" stroke="#FFB300" strokeWidth="1" />
      <path d="M8 2.5c-1.8 1.5-2.8 3.4-2.8 5.5S6.2 11.5 8 13" stroke="#FFB300" strokeWidth="1" />
    </svg>
  ),
}

export function AppIcon({ appId, className = 'w-4 h-4' }: { appId: string; className?: string }) {
  const icon = ICONS[appId]
  if (!icon) {
    return (
      <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden>
        <rect x="2" y="2" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="1.2" />
      </svg>
    )
  }
  return <span className={`inline-flex shrink-0 ${className}`}>{icon}</span>
}
