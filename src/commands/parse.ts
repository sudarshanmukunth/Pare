export function firstDoubleQuoted(input: string) {
  const m = input.match(/"([^"]+)"/)
  return m ? m[1] : null
}

