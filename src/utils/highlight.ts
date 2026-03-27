function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function highlight(content: string, query: string): string {
  const q = query.trim()
  if (!q) return content
  const re = new RegExp(escapeRegExp(q), 'ig')
  return content.replace(re, (m) => `[${m}]`)
}

