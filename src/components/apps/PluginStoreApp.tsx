import { useEffect, useMemo, useState } from 'react'
import { api, type PluginRow } from '../../db/client'

const CATALOG = [
  { id: 'pare.git-tools', name: 'Git Tools', version: '1.0.0', capabilities: ['commands', 'widgets'] },
  { id: 'pare.markdown-preview', name: 'Markdown Preview', version: '1.0.0', capabilities: ['widgets'] },
  { id: 'pare.calendar', name: 'Calendar Panel', version: '1.0.0', capabilities: ['panels'] },
]

export function PluginStoreApp() {
  const [installed, setInstalled] = useState<PluginRow[]>([])

  async function refresh() {
    setInstalled(await api.plugins.list())
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const rows = await api.plugins.list()
      if (!cancelled) setInstalled(rows)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const installedMap = useMemo(() => new Map(installed.map((p) => [p.id, p])), [installed])

  async function install(id: string, name: string, version: string, capabilities: string[]) {
    await api.plugins.install({
      id,
      name,
      version,
      manifest_json: JSON.stringify({ id, name, version, capabilities }),
    })
    await refresh()
  }

  return (
    <div className="h-full p-2 text-xs flex flex-col gap-2">
      <div className="border border-[#2a2a2a] p-2">
        Plugin Store (safe manifest mode)
      </div>
      <div className="flex-1 overflow-auto border border-[#2a2a2a]">
        {CATALOG.map((p) => {
          const current = installedMap.get(p.id)
          return (
            <div key={p.id} className="border-b border-[#1d1d1d] px-2 py-2">
              <div className="text-amber">{p.name}</div>
              <div className="text-muted">{p.id} v{p.version}</div>
              <div className="text-muted">caps: {p.capabilities.join(', ')}</div>
              <div className="mt-2 flex gap-2">
                {!current ? (
                  <button className="border border-[#2a2a2a] px-2 py-1" onClick={() => void install(p.id, p.name, p.version, p.capabilities)}>
                    install
                  </button>
                ) : (
                  <>
                    {current.status === 'enabled' ? (
                      <button className="border border-[#2a2a2a] px-2 py-1" onClick={() => void api.plugins.disable(p.id).then(refresh)}>
                        disable
                      </button>
                    ) : (
                      <button className="border border-[#2a2a2a] px-2 py-1" onClick={() => void api.plugins.enable(p.id).then(refresh)}>
                        enable
                      </button>
                    )}
                    <button className="border border-[#2a2a2a] px-2 py-1" onClick={() => void api.plugins.uninstall(p.id).then(refresh)}>
                      uninstall
                    </button>
                    <span className="text-muted">status: {current.status}</span>
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

