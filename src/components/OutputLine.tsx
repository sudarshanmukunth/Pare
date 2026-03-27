import type { LineKind } from '../commands'

const kindClass: Record<LineKind, string> = {
  echo: 'text-muted',
  success: 'text-success',
  error: 'text-error',
  info: 'text-amber',
  out: 'text-fg',
}

export function OutputLine({ kind, text, selected = false }: { kind: LineKind; text: string; selected?: boolean }) {
  return (
    <div className={`whitespace-pre-wrap ${kindClass[kind]}`}>
      <span className="inline-block w-4 text-fg">{selected ? <span className="pare-cursor">█</span> : ' '}</span>
      <span>{text}</span>
    </div>
  )
}

