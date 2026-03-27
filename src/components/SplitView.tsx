import type { ReactNode } from 'react'

export function SplitView({
  terminal,
  editor,
}: {
  terminal: ReactNode
  editor?: ReactNode | null
}) {
  // InputBar height is roughly constant; we keep the editor above it.
  const INPUT_BAR_PX = 44

  return (
    <div className="h-full relative">
      <div className="h-full">{terminal}</div>

      {editor ? (
        <div
          className="absolute top-0 left-[40%] w-[60%] overflow-hidden"
          style={{ borderLeft: '1px solid #2a2a2a', bottom: INPUT_BAR_PX }}
        >
          {editor}
        </div>
      ) : null}
    </div>
  )
}

