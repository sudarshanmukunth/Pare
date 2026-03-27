import type { RefObject } from 'react'
import { useEffect, useRef, useState } from 'react'
import { getHistory, pushHistory } from '../db/history'

type Props = {
  value: string
  ghost?: string
  onChange: (v: string) => void
  onSubmit: () => void
  selection?: {
    active: boolean
    onPrev: () => void
    onNext: () => void
    onEnter: () => void
  }
  onClearInput: () => void
  onClearOutput: () => void
  onBlur: () => void
  onTab: () => void
  inputRef?: RefObject<HTMLInputElement | null>
}

export function InputBar({ value, ghost, onChange, onSubmit, selection, onClearInput, onClearOutput, onBlur, onTab, inputRef }: Props) {
  const fallbackRef = useRef<HTMLInputElement | null>(null)
  const ref = inputRef ?? fallbackRef
  const [history, setHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState<number>(-1) // -1 => not navigating
  const [draft, setDraft] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const loaded = await getHistory(100)
      if (!cancelled) setHistory(loaded.reverse())
    })()
    return () => {
      cancelled = true
    }
  }, [])

  function resetHistoryNavigation() {
    setHistoryIndex(-1)
    setDraft(null)
  }

  function setInput(next: string) {
    onChange(next)
    requestAnimationFrame(() => ref.current?.setSelectionRange(next.length, next.length))
  }

  useEffect(() => {
    ref.current?.focus()
  }, [ref])

  return (
    <div className="border-t border-amber/30 px-3 py-2">
      <div className="relative font-mono">
        <div className="pointer-events-none whitespace-pre-wrap break-words">
          <span className="text-amber">❯ </span>
          <span className="text-fg">{value}</span>
          {ghost ? <span className="text-amber/60">{ghost}</span> : null}
          <span className="pare-cursor text-fg">█</span>
        </div>
        <input
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (selection?.active) {
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                selection.onPrev()
                return
              }
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                selection.onNext()
                return
              }
              if (e.key === 'Enter' && value.trim().length === 0) {
                e.preventDefault()
                selection.onEnter()
                return
              }
            }
            if (e.ctrlKey && (e.key === 'p' || e.key === 'P')) {
              e.preventDefault()
              if (!history.length) return
              if (historyIndex === -1) {
                setDraft(value.trim().length ? value : null)
                setHistoryIndex(history.length - 1)
                return setInput(history[history.length - 1])
              }
              if (historyIndex > 0) {
                const nextIndex = historyIndex - 1
                setHistoryIndex(nextIndex)
                return setInput(history[nextIndex])
              }
              return
            }
            if (e.ctrlKey && (e.key === 'n' || e.key === 'N')) {
              e.preventDefault()
              if (!history.length) return
              if (historyIndex === -1) return
              if (historyIndex < history.length - 1) {
                const nextIndex = historyIndex + 1
                setHistoryIndex(nextIndex)
                return setInput(history[nextIndex])
              }
              setHistoryIndex(-1)
              const restore = draft ?? ''
              setDraft(null)
              return setInput(restore)
            }
            if (ghost && e.key === 'ArrowRight') {
              const el = ref.current
              const atEnd = !!el && el.selectionStart === value.length && el.selectionEnd === value.length
              if (atEnd) {
                e.preventDefault()
                onChange(`${value}${ghost}`)
                return
              }
            }
            if (e.key === 'Tab') {
              e.preventDefault()
              return onTab()
            }
            if (e.ctrlKey && (e.key === 'k' || e.key === 'K')) {
              e.preventDefault()
              resetHistoryNavigation()
              return onClearInput()
            }
            if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) {
              e.preventDefault()
              return onClearOutput()
            }
            if (e.key === 'Escape') {
              resetHistoryNavigation()
              return onBlur()
            }
            if (e.key === 'Enter') {
              const trimmed = value.trim()
              if (trimmed) {
                setHistory((h) => [...h, trimmed])
                void pushHistory(trimmed)
                resetHistoryNavigation()
              }
              return onSubmit()
            }
          }}
          className="absolute inset-0 w-full bg-transparent text-transparent caret-transparent outline-none"
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
    </div>
  )
}

