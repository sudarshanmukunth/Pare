import { AppIcon } from './AppIcons'

export type TaskbarWindow = {
  id: string
  appId: string
  title: string
  minimized: boolean
  active: boolean
}

export function Taskbar({
  windows,
  onSelectWindow,
  onCloseWindow,
  onOpenLauncher,
  username,
  onLogout,
}: {
  windows: TaskbarWindow[]
  onSelectWindow: (id: string) => void
  onCloseWindow: (id: string) => void
  onOpenLauncher: () => void
  username: string
  onLogout: () => void
}) {
  return (
    <div className="h-10 border-t border-[#2a2a2a] bg-[#101010] flex items-center px-2 gap-2 text-xs">
      <button
        type="button"
        className="border border-[#2a2a2a] px-2 py-1 hover:border-amber shrink-0"
        onClick={onOpenLauncher}
        title="Open apps"
      >
        ⊞
      </button>
      <div className="flex-1 flex items-center gap-1 overflow-x-auto min-w-0">
        {windows.length === 0 ? (
          <span className="text-muted px-1">No open apps</span>
        ) : (
          windows.map((w) => (
            <div
              key={w.id}
              className={`flex items-center shrink-0 border rounded overflow-hidden ${
                w.active && !w.minimized
                  ? 'border-amber bg-[#1a1810] text-amber'
                  : w.minimized
                    ? 'border-[#2a2a2a] bg-[#0a0a0a] text-muted'
                    : 'border-[#2a2a2a] bg-[#141414] hover:border-amber/50'
              }`}
            >
              <button
                type="button"
                className="flex items-center gap-1.5 px-2 py-1 max-w-[180px]"
                onClick={() => onSelectWindow(w.id)}
                title={w.title}
              >
                <AppIcon appId={w.appId} />
                <span className="truncate">{w.title}</span>
              </button>
              <button
                type="button"
                className="px-1.5 py-1 self-stretch border-l border-[#2a2a2a] hover:bg-[#222] hover:text-error text-muted"
                onClick={(e) => {
                  e.stopPropagation()
                  onCloseWindow(w.id)
                }}
                title={`Close ${w.title}`}
                aria-label={`Close ${w.title}`}
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>
      <div className="text-muted shrink-0 hidden sm:block">{username}</div>
      <button type="button" className="border border-[#2a2a2a] px-2 py-1 hover:border-error shrink-0" onClick={onLogout}>
        logout
      </button>
    </div>
  )
}
