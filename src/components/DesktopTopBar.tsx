import { useEffect, useState } from 'react'
import { api } from '../db/client'

export function DesktopTopBar() {
  const [now, setNow] = useState(() => new Date())
  const [notif, setNotif] = useState({ upcomingEvents: 0 })

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      const s = await api.notifications.summary()
      if (!cancelled) setNotif(s)
    }
    void run()
    const id = window.setInterval(() => void run(), 5000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  return (
    <div className="absolute left-0 right-0 top-0 h-8 z-[10000] border-b border-[#2a2a2a] bg-[#0f1118] flex items-center px-2 text-xs">
      <div className="text-amber">Pare Desktop</div>
      <div className="mx-3 text-muted">|</div>
      <div className="text-muted">workspace shell</div>
      <div className="ml-auto flex items-center gap-2">
        <div className="border border-[#2a2a2a] px-2 py-1 text-muted">events today {notif.upcomingEvents}</div>
        <div className="text-muted">
          {now.toLocaleDateString()} {now.toLocaleTimeString()}
        </div>
      </div>
    </div>
  )
}
