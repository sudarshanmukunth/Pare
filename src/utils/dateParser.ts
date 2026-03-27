import { addDays, addWeeks, addYears, endOfDay, isBefore, isValid, startOfWeek } from 'date-fns'

type Weekday = { idx: number; keys: string[] }

const weekdays: Weekday[] = [
  { idx: 0, keys: ['sun', 'sunday'] },
  { idx: 1, keys: ['mon', 'monday'] },
  { idx: 2, keys: ['tue', 'tuesday'] },
  { idx: 3, keys: ['wed', 'wednesday'] },
  { idx: 4, keys: ['thu', 'thursday'] },
  { idx: 5, keys: ['fri', 'friday'] },
  { idx: 6, keys: ['sat', 'saturday'] },
]

const monthMap: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
}

function endOfToday(now: Date) {
  return endOfDay(now)
}

function resolveWeekday(nextWeekdayIndex: number, now: Date) {
  const todayIndex = now.getDay()
  let diffDays = (nextWeekdayIndex - todayIndex + 7) % 7
  // If today is the target weekday, "next" means a full week later.
  if (diffDays === 0) diffDays = 7
  return endOfDay(addDays(now, diffDays))
}

export function parseDueDate(input: string): Date | undefined {
  const now = new Date()
  const raw = input.trim()
  if (!raw) return undefined

  const s = raw.toLowerCase().trim()

  // today / tomorrow
  if (s === 'today') return endOfDay(now)
  if (s === 'tomorrow') return endOfDay(addDays(now, 1))

  // next week => Monday of next week
  if (s === 'next week') {
    const thisWeekMon = startOfWeek(now, { weekStartsOn: 1 })
    return endOfDay(addWeeks(thisWeekMon, 1))
  }

  // in N days / in N weeks
  {
    const m = s.match(/^in\s+(\d+)\s+(day|days)$/)
    if (m) {
      const n = Number(m[1])
      if (Number.isFinite(n) && n >= 0) return endOfDay(addDays(now, n))
    }
  }
  {
    const m = s.match(/^in\s+(\d+)\s+(week|weeks)$/)
    if (m) {
      const n = Number(m[1])
      if (Number.isFinite(n) && n >= 0) return endOfDay(addWeeks(now, n))
    }
  }

  // Weekday names (mon, tue, ..., sunday)
  {
    const m = s.match(/^(sun|sunday|mon|monday|tue|tuesday|wed|wednesday|thu|thursday|fri|friday|sat|saturday)\b/)
    if (m) {
      const key = m[1]
      const found = weekdays.find((w) => w.keys.includes(key))
      if (found) return resolveWeekday(found.idx, now)
    }
  }

  // Month + day: dec 25 / 25 dec / december 25 / 25 december
  {
    const decFirst = s.match(/^([a-z]+)\s+(\d{1,2})$/)
    if (decFirst) {
      const monthKey = decFirst[1]
      const dayNum = Number(decFirst[2])
      const monthIndex = monthMap[monthKey]
      if (monthIndex !== undefined && Number.isFinite(dayNum)) {
        const year = now.getFullYear()
        const candidate = new Date(year, monthIndex, dayNum)
        if (!isValid(candidate)) return undefined

        const candidateEnd = endOfDay(candidate)
        if (isBefore(candidateEnd, endOfToday(now))) return endOfDay(addYears(candidate, 1))
        return candidateEnd
      }
    }

    const dayFirst = s.match(/^(\d{1,2})\s+([a-z]+)$/)
    if (dayFirst) {
      const dayNum = Number(dayFirst[1])
      const monthKey = dayFirst[2]
      const monthIndex = monthMap[monthKey]
      if (monthIndex !== undefined && Number.isFinite(dayNum)) {
        const year = now.getFullYear()
        const candidate = new Date(year, monthIndex, dayNum)
        if (!isValid(candidate)) return undefined

        const candidateEnd = endOfDay(candidate)
        if (isBefore(candidateEnd, endOfToday(now))) return endOfDay(addYears(candidate, 1))
        return candidateEnd
      }
    }
  }

  return undefined
}

