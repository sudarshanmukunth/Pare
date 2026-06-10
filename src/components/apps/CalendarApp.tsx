import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  addDays,
  addHours,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { api, type CalendarEventRow } from '../../db/client'
import { eventColor } from './calendarColors'
import { EventModal, type EventFormState } from './EventModal'

type ViewMode = 'month' | 'week' | 'day'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const HOURS = Array.from({ length: 24 }, (_, i) => i)
const HOUR_PX = 44

function eventEnd(ev: CalendarEventRow): Date {
  if (ev.ends_at) {
    const end = new Date(ev.ends_at)
    if (!Number.isNaN(end.getTime())) return end
  }
  return addHours(new Date(ev.starts_at), 1)
}

function eventsOnDay(events: CalendarEventRow[], day: Date): CalendarEventRow[] {
  const dayStart = startOfDay(day)
  const dayEnd = endOfDay(day)
  return events.filter((ev) => {
    const start = new Date(ev.starts_at)
    const end = eventEnd(ev)
    return start <= dayEnd && end >= dayStart
  })
}

function eventsInRange(events: CalendarEventRow[], start: Date, end: Date): CalendarEventRow[] {
  return events.filter((ev) => {
    const evStart = new Date(ev.starts_at)
    const evEnd = eventEnd(ev)
    return evStart <= end && evEnd >= start
  })
}

function newEventId() {
  return `EV${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 6)}`
}

function btn(active = false) {
  return `border px-2 py-1 ${active ? 'border-amber text-amber' : 'border-[#2a2a2a] hover:border-amber/60'}`
}

function EventChip({
  ev,
  compact,
  onClick,
}: {
  ev: CalendarEventRow
  compact?: boolean
  onClick: (ev: CalendarEventRow) => void
}) {
  const c = eventColor(ev.color)
  return (
    <button
      type="button"
      className={`block w-full text-left truncate rounded px-1 ${compact ? 'text-[10px] leading-tight py-0.5' : 'text-[11px] py-1'}`}
      style={{ backgroundColor: c.bg, borderLeft: `2px solid ${c.border}`, color: c.text }}
      onClick={(e) => {
        e.stopPropagation()
        onClick(ev)
      }}
    >
      {!compact ? format(new Date(ev.starts_at), 'h:mm a') + ' ' : ''}
      {ev.title}
    </button>
  )
}

export function CalendarApp() {
  const [events, setEvents] = useState<CalendarEventRow[]>([])
  const [view, setView] = useState<ViewMode>('month')
  const [cursor, setCursor] = useState(() => new Date())
  const [modal, setModal] = useState<{ mode: 'create' | 'edit'; event?: CalendarEventRow; seedDate?: Date } | null>(null)
  const [icsMsg, setIcsMsg] = useState('')

  const refresh = useCallback(async () => {
    setEvents(await api.calendar.list())
  }, [])

  useEffect(() => {
    let cancelled = false
    void api.calendar.list().then((rows) => {
      if (!cancelled) setEvents(rows)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const range = useMemo(() => {
    if (view === 'day') return { start: startOfDay(cursor), end: endOfDay(cursor) }
    if (view === 'week') {
      return {
        start: startOfWeek(cursor, { weekStartsOn: 0 }),
        end: endOfWeek(cursor, { weekStartsOn: 0 }),
      }
    }
    return {
      start: startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 }),
      end: endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 }),
    }
  }, [cursor, view])

  const monthDays = useMemo(
    () => eachDayOfInterval({ start: range.start, end: range.end }),
    [range.end, range.start],
  )

  const weekDays = useMemo(() => {
    const start = startOfWeek(cursor, { weekStartsOn: 0 })
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [cursor])

  function jump(delta: number) {
    setCursor((d) => {
      if (view === 'day') return addDays(d, delta)
      if (view === 'week') return addWeeks(d, delta)
      return addMonths(d, delta)
    })
  }

  function openCreate(seedDate?: Date) {
    setModal({ mode: 'create', seedDate: seedDate ?? cursor })
  }

  function openEdit(event: CalendarEventRow) {
    setModal({ mode: 'edit', event })
  }

  async function saveEvent(form: EventFormState) {
    const starts_at = new Date(form.startsAt).toISOString()
    const ends_at = form.endsAt ? new Date(form.endsAt).toISOString() : null
    if (modal?.mode === 'edit' && modal.event) {
      await api.calendar.update({
        id: modal.event.id,
        title: form.title,
        description: form.description.trim(),
        starts_at,
        ends_at,
        color: form.color,
      })
    } else {
      await api.calendar.add({
        id: newEventId(),
        title: form.title,
        description: form.description.trim(),
        starts_at,
        ends_at,
        color: form.color,
        source: 'manual',
        created_at: new Date().toISOString(),
      })
    }
    await refresh()
  }

  async function deleteEvent() {
    if (!modal?.event) return
    await api.calendar.delete(modal.event.id)
    await refresh()
  }

  async function onIcsPick(file: File | null) {
    if (!file) return
    const text = await file.text()
    const r = await api.calendar.importIcs(text)
    setIcsMsg(`imported ${r.imported} events`)
    await refresh()
  }

  const headerLabel = useMemo(() => {
    if (view === 'day') return format(cursor, 'EEEE, MMMM d, yyyy')
    if (view === 'week') {
      const s = startOfWeek(cursor, { weekStartsOn: 0 })
      const e = endOfWeek(cursor, { weekStartsOn: 0 })
      return `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`
    }
    return format(cursor, 'MMMM yyyy')
  }, [cursor, view])

  function renderMonthView() {
    return (
      <div className="flex flex-col flex-1 min-h-0 border border-[#2a2a2a]">
        <div className="grid grid-cols-7 border-b border-[#2a2a2a] bg-[#0f0f0f]">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-2 py-1.5 text-muted text-center border-r border-[#1a1a1a] last:border-r-0">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 flex-1 auto-rows-fr min-h-0 overflow-auto">
          {monthDays.map((day) => {
            const dayEvents = eventsOnDay(events, day)
            const inMonth = isSameMonth(day, cursor)
            return (
              <button
                key={day.toISOString()}
                type="button"
                className={`min-h-[72px] p-1 border-r border-b border-[#1a1a1a] text-left align-top hover:bg-[#141414] flex flex-col gap-0.5 ${inMonth ? '' : 'opacity-40'}`}
                onClick={() => openCreate(day)}
              >
                <span
                  className={`inline-flex w-6 h-6 items-center justify-center rounded-full text-[11px] mb-0.5 ${
                    isToday(day) ? 'bg-amber text-bg font-bold' : 'text-muted'
                  }`}
                >
                  {format(day, 'd')}
                </span>
                {dayEvents.slice(0, 3).map((ev) => (
                  <EventChip key={ev.id} ev={ev} compact onClick={openEdit} />
                ))}
                {dayEvents.length > 3 ? (
                  <span className="text-[10px] text-muted px-1">+{dayEvents.length - 3} more</span>
                ) : null}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  function renderTimeGrid(days: Date[]) {
    const rangeEvents = eventsInRange(events, startOfDay(days[0]), endOfDay(days[days.length - 1]))
    return (
      <div className="flex flex-1 min-h-0 border border-[#2a2a2a] overflow-auto">
        <div className="w-12 shrink-0 border-r border-[#2a2a2a] bg-[#0f0f0f]">
          <div className="h-8 border-b border-[#2a2a2a]" />
          {HOURS.map((h) => (
            <div key={h} className="text-[10px] text-muted text-right pr-1 border-b border-[#1a1a1a]" style={{ height: HOUR_PX }}>
              {format(new Date(2000, 0, 1, h), 'ha')}
            </div>
          ))}
        </div>
        <div className="flex-1 min-w-0">
          <div className="grid sticky top-0 z-10 bg-[#0f0f0f]" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {days.map((day) => (
              <button
                key={day.toISOString()}
                type="button"
                className={`h-8 border-b border-r border-[#2a2a2a] text-center text-[11px] hover:bg-[#1a1a1a] ${isToday(day) ? 'text-amber' : 'text-muted'}`}
                onClick={() => {
                  setCursor(day)
                  if (view !== 'day') setView('day')
                }}
              >
                {format(day, view === 'day' ? 'EEEE d' : 'EEE d')}
              </button>
            ))}
          </div>
          <div className="grid relative" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {days.map((day) => (
              <div key={day.toISOString()} className="relative border-r border-[#1a1a1a]">
                {HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className="w-full border-b border-[#1a1a1a] hover:bg-[#121212]/80 block"
                    style={{ height: HOUR_PX }}
                    onClick={() => {
                      const seed = new Date(day)
                      seed.setHours(h, 0, 0, 0)
                      openCreate(seed)
                    }}
                  />
                ))}
                {rangeEvents
                  .filter((ev) => isSameDay(new Date(ev.starts_at), day))
                  .map((ev) => {
                    const start = new Date(ev.starts_at)
                    const end = eventEnd(ev)
                    const top = (start.getHours() + start.getMinutes() / 60) * HOUR_PX
                    const height = Math.max(((end.getTime() - start.getTime()) / 3_600_000) * HOUR_PX, 20)
                    const c = eventColor(ev.color)
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        className="absolute left-0.5 right-0.5 rounded px-1 py-0.5 text-left text-[10px] overflow-hidden z-[1]"
                        style={{
                          top,
                          height,
                          backgroundColor: c.bg,
                          borderLeft: `2px solid ${c.border}`,
                          color: c.text,
                        }}
                        onClick={() => openEdit(ev)}
                      >
                        <div className="font-medium truncate">{ev.title}</div>
                        <div className="opacity-80 truncate">
                          {format(start, 'h:mm a')}
                          {ev.ends_at ? ` – ${format(end, 'h:mm a')}` : ''}
                        </div>
                      </button>
                    )
                  })}
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full text-xs flex flex-col gap-2 p-2 relative">
      <div className="flex items-center gap-2 flex-wrap border border-[#2a2a2a] p-2 bg-[#0f0f0f]">
        <button type="button" className={btn(view === 'month')} onClick={() => setView('month')}>
          Month
        </button>
        <button type="button" className={btn(view === 'week')} onClick={() => setView('week')}>
          Week
        </button>
        <button type="button" className={btn(view === 'day')} onClick={() => setView('day')}>
          Day
        </button>
        <div className="w-px h-5 bg-[#2a2a2a] mx-1" />
        <button type="button" className={btn()} onClick={() => jump(-1)}>
          ←
        </button>
        <button type="button" className={btn()} onClick={() => setCursor(new Date())}>
          Today
        </button>
        <button type="button" className={btn()} onClick={() => jump(1)}>
          →
        </button>
        <span className="text-amber ml-1">{headerLabel}</span>
        <div className="flex-1" />
        <button type="button" className={`${btn()} text-amber border-amber/50`} onClick={() => openCreate()}>
          + New Event
        </button>
        <label className={`${btn()} cursor-pointer`}>
          Import .ics
          <input type="file" accept=".ics,text/calendar" className="hidden" onChange={(e) => void onIcsPick(e.target.files?.[0] ?? null)} />
        </label>
        {icsMsg ? <span className="text-muted">{icsMsg}</span> : null}
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        {view === 'month' ? renderMonthView() : renderTimeGrid(view === 'day' ? [cursor] : weekDays)}
      </div>

      {modal ? (
        <EventModal
          mode={modal.mode}
          initial={modal.event}
          seedDate={modal.seedDate}
          onClose={() => setModal(null)}
          onSave={saveEvent}
          onDelete={modal.mode === 'edit' ? deleteEvent : undefined}
        />
      ) : null}
    </div>
  )
}
