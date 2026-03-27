import type { FC } from 'react'

export const DocStatusBar: FC<{
  words: number
  lines: number
  dirty: boolean
}> = ({ words, lines, dirty }) => {
  const label = dirty ? 'unsaved' : 'saved'
  const cls = dirty ? 'text-amber' : 'text-success'
  return (
    <div className="px-3 py-2 text-[12px] leading-[1.25] text-fg">
      <span>words: {words}</span> <span className="text-fg">·</span>{' '}
      <span>lines: {lines}</span> <span className="text-fg">·</span>{' '}
      <span className={cls}>{label}</span>
    </div>
  )
}

