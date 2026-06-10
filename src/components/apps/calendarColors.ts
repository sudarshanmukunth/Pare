export const EVENT_COLORS = {
  amber: { bg: 'rgba(255,179,0,0.22)', border: '#FFB300', text: '#FFB300' },
  blue: { bg: 'rgba(59,130,246,0.22)', border: '#3b82f6', text: '#60a5fa' },
  green: { bg: 'rgba(0,255,136,0.18)', border: '#00FF88', text: '#00FF88' },
  red: { bg: 'rgba(255,68,68,0.2)', border: '#FF4444', text: '#FF4444' },
  purple: { bg: 'rgba(168,85,247,0.2)', border: '#a855f7', text: '#c084fc' },
  cyan: { bg: 'rgba(6,182,212,0.2)', border: '#06b6d4', text: '#22d3ee' },
  orange: { bg: 'rgba(249,115,22,0.2)', border: '#f97316', text: '#fb923c' },
} as const

export type EventColorId = keyof typeof EVENT_COLORS

export const EVENT_COLOR_IDS = Object.keys(EVENT_COLORS) as EventColorId[]

export function eventColor(id: string | null | undefined): (typeof EVENT_COLORS)[EventColorId] {
  if (id && id in EVENT_COLORS) return EVENT_COLORS[id as EventColorId]
  return EVENT_COLORS.amber
}
