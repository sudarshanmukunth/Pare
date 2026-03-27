import { addDays, format, isValid, parseISO, startOfDay } from 'date-fns'

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const

function nextOrSameWeekday(from: Date, weekdayIndex: number) {
  const d = startOfDay(from)
  const diff = (weekdayIndex - d.getDay() + 7) % 7
  return addDays(d, diff)
}

export function parseDueToken(token: string, now = new Date()): string | null {
  const raw = token.trim().toLowerCase()
  if (!raw) return null
  if (raw === 'none') return null
  if (raw === 'today') return format(startOfDay(now), 'yyyy-MM-dd')
  if (raw === 'tomorrow') return format(addDays(startOfDay(now), 1), 'yyyy-MM-dd')

  const wd = weekdays.indexOf(raw as (typeof weekdays)[number])
  if (wd >= 0) return format(nextOrSameWeekday(now, wd), 'yyyy-MM-dd')

  const iso = parseISO(raw)
  if (isValid(iso)) return format(startOfDay(iso), 'yyyy-MM-dd')
  return null
}

