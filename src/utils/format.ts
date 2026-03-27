export function formatTaskId(id: number) {
  return `#${String(id).padStart(3, '0')}`
}

export function stripOuterQuotes(s: string) {
  const t = s.trim()
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1)
  return t
}

