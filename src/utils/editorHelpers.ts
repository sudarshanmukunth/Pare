export function countWords(content: string) {
  const t = content.trim()
  if (!t) return 0
  return t.split(/\s+/).filter(Boolean).length
}

export function countLines(content: string) {
  const parts = content.split('\n')
  return Math.max(1, parts.length)
}

export function debounce<TArgs extends unknown[]>(fn: (...args: TArgs) => void, waitMs: number) {
  let timer: ReturnType<typeof setTimeout> | null = null
  const debounced = (...args: TArgs) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), waitMs)
  }
  const withCancel = debounced as ((...args: TArgs) => void) & { cancel: () => void }
  withCancel.cancel = () => {
    if (timer) clearTimeout(timer)
    timer = null
  }
  return withCancel
}

