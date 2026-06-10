export const BROWSER_HOME = 'https://duckduckgo.com/'

export function resolveBrowserUrl(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return BROWSER_HOME
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^localhost(:\d+)?(\/|$)/i.test(trimmed)) return `http://${trimmed}`
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed) && !trimmed.includes(' ')) return `https://${trimmed}`
  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`
}

export function isBookmarked(url: string, bookmarks: Array<{ url: string }>): boolean {
  return bookmarks.some((b) => b.url === url)
}
