import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import type { Doc } from '../types'
import { debounce, countLines, countWords } from '../utils/editorHelpers'
import { DocStatusBar } from './DocStatusBar'

export function DocEditor({
  doc,
  content,
  dirty,
  onContentChange,
  onAutoSave,
  textareaRef,
  onRequestTerminalFocus,
}: {
  doc: Doc
  content: string
  dirty: boolean
  onContentChange: (next: string) => void
  onAutoSave: (content: string) => void
  textareaRef?: RefObject<HTMLTextAreaElement | null>
  onRequestTerminalFocus: () => void
}) {
  const internalTextareaRef = useRef<HTMLTextAreaElement | null>(null)
  const activeTextareaRef = textareaRef ?? internalTextareaRef
  const gutterInnerRef = useRef<HTMLDivElement | null>(null)

  const words = useMemo(() => countWords(content), [content])
  const lines = useMemo(() => countLines(content), [content])
  const lineNumbers = useMemo(() => Array.from({ length: lines }, (_, i) => i + 1), [lines])

  const doAutoSave = useMemo(() => debounce((c: string) => onAutoSave(c), 2000), [onAutoSave])

  useEffect(() => {
    if (!dirty) {
      doAutoSave.cancel()
      return
    }
    doAutoSave(content)
    return () => doAutoSave.cancel()
  }, [content, dirty, doAutoSave])

  useEffect(() => {
    const top = activeTextareaRef.current?.scrollTop ?? 0
    if (gutterInnerRef.current) gutterInnerRef.current.style.transform = `translateY(${-top}px)`
  }, [lines, activeTextareaRef])

  return (
    <div className="h-full flex flex-col" style={{ background: '#0d0d0d', color: '#e5e5e5' }}>
      <div className="px-3 py-2 text-[12px] leading-[1.25]" style={{ color: '#444' }}>
        <span>TXTDOC</span> <span className="text-amber">· {doc.id}</span> <span className="text-amber">· {doc.title}</span>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden flex">
        <div className="w-12 select-none" style={{ color: '#444' }}>
          <div className="overflow-hidden" style={{ padding: '8px 0' }}>
            <div ref={gutterInnerRef} style={{ transform: 'translateY(0px)' }}>
              {lineNumbers.map((n) => (
                <div key={n} className="text-[12px] leading-[1.25] px-2">
                  {n}
                </div>
              ))}
            </div>
          </div>
        </div>

        <textarea
          ref={activeTextareaRef}
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
          onScroll={() => {
            const top = activeTextareaRef.current?.scrollTop ?? 0
            if (gutterInnerRef.current) gutterInnerRef.current.style.transform = `translateY(${-top}px)`
          }}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault()
              onRequestTerminalFocus()
            }
          }}
          spellCheck={false}
          className="flex-1 min-w-0 resize-none bg-[#0d0d0d] text-[#e5e5e5] font-mono text-[12px] leading-[1.25] px-2 pt-2 pb-2 outline-none overflow-y-auto"
        />
      </div>

      <DocStatusBar words={words} lines={lines} dirty={dirty} />
    </div>
  )
}

