import { useEffect, useState } from 'react'

export function NameInputModal({
  title,
  label,
  initial,
  onClose,
  onConfirm,
}: {
  title: string
  label: string
  initial: string
  onClose: () => void
  onConfirm: (name: string) => void | Promise<void>
}) {
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function submit() {
    const name = value.trim()
    if (!name) {
      setError('Name is required')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onConfirm(name)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-sm border border-[#2a2a2a] bg-[#111] text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="px-3 py-2 border-b border-[#2a2a2a] text-amber">{title}</div>
        <div className="p-3 space-y-2">
          <label className="block">
            <span className="text-muted mb-1 block">{label}</span>
            <input
              className="w-full bg-bg border border-[#2a2a2a] px-2 py-1.5"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void submit()
              }}
              autoFocus
            />
          </label>
          {error ? <div className="text-error">{error}</div> : null}
        </div>
        <div className="px-3 py-2 border-t border-[#2a2a2a] flex gap-2">
          <button type="button" className="border border-amber text-amber px-3 py-1 disabled:opacity-50" disabled={busy} onClick={() => void submit()}>
            Create
          </button>
          <button type="button" className="border border-[#2a2a2a] px-3 py-1" disabled={busy} onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
