import type { TerminalLine } from './types'

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function echo(text: string): TerminalLine {
  return { id: uid(), kind: 'echo', text }
}
export function success(text: string): TerminalLine {
  return { id: uid(), kind: 'success', text }
}
export function error(text: string): TerminalLine {
  return { id: uid(), kind: 'error', text }
}
export function info(text: string): TerminalLine {
  return { id: uid(), kind: 'info', text }
}
export function out(text: string): TerminalLine {
  return { id: uid(), kind: 'out', text }
}

