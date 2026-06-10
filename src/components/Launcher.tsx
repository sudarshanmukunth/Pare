type AppDef = { id: string; title: string }

export function Launcher({
  apps,
  onLaunch,
}: {
  apps: AppDef[]
  onLaunch: (appId: string) => void
}) {
  return (
    <div className="border border-[#2a2a2a] bg-[#141414] p-2 text-xs w-72">
      <div className="text-amber mb-2">launcher</div>
      <div className="grid grid-cols-2 gap-2">
        {apps.map((app) => (
          <button
            key={app.id}
            className="border border-[#2a2a2a] px-2 py-2 text-left hover:border-amber"
            onClick={() => onLaunch(app.id)}
          >
            {app.title}
          </button>
        ))}
      </div>
    </div>
  )
}

