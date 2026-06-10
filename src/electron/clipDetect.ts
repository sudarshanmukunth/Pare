/** Classify clipboard text for smart tagging (#clip + #url | #code | #text). */

export type ClipKind = 'url' | 'code' | 'text'

const CODE_LINE =
  /^\s*(function|const|let|var|class|interface|type|import|export|def|async|await|return|if|for|while|switch|case|try|catch|public|private|protected|static|SELECT|INSERT|UPDATE|DELETE|FROM|WHERE|JOIN|BEGIN|END)\b/i

function looksLikeUrl(s: string): boolean {
  const t = s.trim()
  if (!t) return false
  const token = t.split(/\s/)[0] ?? t
  if (/^https?:\/\//i.test(token)) {
    try {
      const u = new URL(token)
      return u.protocol === 'http:' || u.protocol === 'https:'
    } catch {
      return false
    }
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) {
    try {
      new URL(t)
      return true
    } catch {
      return false
    }
  }
  return false
}

function looksLikeCode(s: string): boolean {
  const lines = s.split(/\r?\n/).filter((l) => l.trim().length > 0)
  let score = 0

  if (lines.length >= 4) score += 2
  else if (lines.length >= 2) score += 1

  for (const line of lines) {
    if (CODE_LINE.test(line)) score += 2
    if (/^\t+\S/.test(line) || /^ {2,}\S/.test(line)) score += 1
  }

  if (/=>|\(\s*\)\s*=>|&&|\|\||===|!==|::|\b(?:fn|impl|use|mut|let)\b/.test(s)) score += 2
  if (/[{}]/.test(s) && lines.length >= 2) score += 2
  if (/;\s*(\r?\n|$)/m.test(s) && /[{}();]/.test(s)) score += 1
  if (lines.length >= 3 && /^\s*[[{]/.test(s.trim()) && /[\]}]\s*;?\s*$/m.test(s.trim())) score += 2

  return score >= 4
}

export function detectClipKind(raw: string): ClipKind {
  const text = raw.trimEnd()
  if (!text.trim()) return 'text'

  const singleLine = !/\r?\n/.test(text)
  const firstLine = (text.split(/\r?\n/)[0] ?? '').trim()

  if (singleLine && looksLikeUrl(text.trim())) return 'url'
  if (looksLikeUrl(firstLine) && text.split(/\r?\n/).filter((l) => l.trim()).length === 1) return 'url'

  if (looksLikeCode(text)) return 'code'

  return 'text'
}
