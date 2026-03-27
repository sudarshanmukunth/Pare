const TAG_RE = /#([A-Za-z0-9-]+)/g

export function extractTags(content: string): string[] {
  const tags: string[] = []
  const seen = new Set<string>()

  for (const m of content.matchAll(TAG_RE)) {
    const raw = m[1]
    if (!raw) continue
    const tag = raw.toLowerCase()
    if (seen.has(tag)) continue
    seen.add(tag)
    tags.push(tag)
  }

  return tags
}

export function stripTags(content: string): string {
  return content
    .replace(TAG_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
}

