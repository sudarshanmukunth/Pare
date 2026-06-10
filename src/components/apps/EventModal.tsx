import { useEffect, useState } from 'react'
import type { CalendarEventRow } from '../../db/client'
import { EVENT_COLOR_IDS, EVENT_COLORS, type EventColorId } from './calendarColors'

export type EventFormState = {
  title: string
  description: string
  startsAt: string
  endsAt: string
  color: EventColorId
}

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function defaultEndFromStart(startLocal: string): string {
  if (!startLocal) return ''
  const d = new Date(startLocal)
  if (Number.isNaN(d.getTime())) return ''
  d.setHours(d.getHours() + 1)
  return toLocalInput(d.toISOString())
}

export function EventModal({
  mode,
  initial,
  seedDate,
  onClose,
  onSave,
  onDelete,
}: {
  mode: 'create' | 'edit'
  initial?: CalendarEventRow | null
  seedDate?: Date | null
  onClose: () => void
  onSave: (form: EventFormState) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [form, setForm] = useState<EventFormState>(() => {
    if (initial) {
      return {
        title: initial.title,
        description: initial.description,
        startsAt: toLocalInput(initial.starts_at),
        endsAt: toLocalInput(initial.ends_at),
        color: (initial.color as EventColorId) in EVENT_COLORS ? (initial.color as EventColorId) : 'amber',
      }
    }
    const start = seedDate ?? new Date()
    start.setMinutes(0, 0, 0)
    const startStr = toLocalInput(start.toISOString())
    return {
      title: '',
      description: '',
      startsAt: startStr,
      endsAt: defaultEndFromStart(startStr),
      color: 'amber',
    }
  })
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
    const title = form.title.trim()
    if (!title) {
      setError('Title is required')
      return
    }
    if (!form.startsAt) {
      setError('Start date/time is required')
      return
    }
    const start = new Date(form.startsAt)
    if (Number.isNaN(start.getTime())) {
      setError('Invalid start date/time')
      return
    }
    if (form.endsAt) {
      const end = new Date(form.endsAt)
      if (Number.isNaN(end.getTime())) {
        setError('Invalid end date/time')
        return
      }
      if (end < start) {
        setError('End must be after start')
        return
      }
    }
    setBusy(true)
    setError('')
    try {
      await onSave({ ...form, title })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save event')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!onDelete) return
    setBusy(true)
    try {
      await onDelete()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete event')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md border border-[#2a2a2a] bg-[#111] text-xs shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3 py-2 border-b border-[#2a2a2a] flex items-center justify-between">
          <span className="text-amber">{mode === 'create' ? 'New Event' : 'Edit Event'}</span>
          <button type="button" className="border border-[#2a2a2a] px-2 py-0.5 hover:border-amber" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="p-3 space-y-2">
          <label className="block">
            <span className="text-muted mb-1 block">Title *</span>
            <input
              className="w-full bg-bg border border-[#2a2a2a] px-2 py-1.5"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              autoFocus
            />
          </label>
          <label className="block">
            <span className="text-muted mb-1 block">Description</span>
            <textarea
              className="w-full bg-bg border border-[#2a2a2a] px-2 py-1.5 min-h-[72px] resize-y"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-muted mb-1 block">Starts *</span>
              <input
                type="datetime-local"
                className="w-full bg-bg border border-[#2a2a2a] px-2 py-1.5"
                value={form.startsAt}
                onChange={(e) => {
                  const startsAt = e.target.value
                  setForm((f) => ({
                    ...f,
                    startsAt,
                    endsAt: f.endsAt || defaultEndFromStart(startsAt),
                  }))
                }}
              />
            </label>
            <label className="block">
              <span className="text-muted mb-1 block">Ends</span>
              <input
                type="datetime-local"
                className="w-full bg-bg border border-[#2a2a2a] px-2 py-1.5"
                value={form.endsAt}
                onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
              />
            </label>
          </div>
          <div>
            <span className="text-muted mb-1 block">Color</span>
            <div className="flex flex-wrap gap-2">
              {EVENT_COLOR_IDS.map((id) => {
                const c = EVENT_COLORS[id]
                const active = form.color === id
                return (
                  <button
                    key={id}
                    type="button"
                    title={id}
                    className={`w-7 h-7 rounded border-2 ${active ? 'ring-1 ring-white/40' : ''}`}
                    style={{ backgroundColor: c.border, borderColor: active ? '#e6e6e6' : 'transparent' }}
                    onClick={() => setForm((f) => ({ ...f, color: id }))}
                  />
                )
              })}
            </div>
          </div>
          {error ? <div className="text-error">{error}</div> : null}
        </div>
        <div className="px-3 py-2 border-t border-[#2a2a2a] flex items-center gap-2">
          <button
            type="button"
            className="border border-amber text-amber px-3 py-1 disabled:opacity-50"
            disabled={busy}
            onClick={() => void submit()}
          >
            {mode === 'create' ? 'Create' : 'Save'}
          </button>
          <button type="button" className="border border-[#2a2a2a] px-3 py-1" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          {mode === 'edit' && onDelete ? (
            <button
              type="button"
              className="ml-auto border border-error/50 text-error px-3 py-1 disabled:opacity-50"
              disabled={busy}
              onClick={() => void remove()}
            >
              Delete
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
