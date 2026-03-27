import type { TerminalLine } from '../commands/types'

function line(kind: TerminalLine['kind'], text: string): TerminalLine {
  return { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, kind, text }
}

export function getSplashLoadingLines(): TerminalLine[] {
  return [line('echo', 'initialising...')]
}

export function getSplashErrorLines(message: string): TerminalLine[] {
  return [line('error', `✗ error: ${message}`)]
}

export function getSplashLines({
  tasksPending,
  notesSaved,
  dbPath,
}: {
  tasksPending: number
  notesSaved: number
  dbPath: string | null
}): TerminalLine[] {

  const tasksKind: TerminalLine['kind'] = tasksPending === 0 ? 'success' : 'info'

  const logo = [
    '██████╗  █████╗ ██████╗ ███████╗',
    '██╔══██╗██╔══██╗██╔══██╗██╔════╝',
    '██████╔╝███████║██████╔╝█████╗',
    '██╔═══╝ ██╔══██║██╔══██╗██╔══╝',
    '██║     ██║  ██║██║  ██║███████╗',
    '╚═╝     ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝',
  ]

  const dim = 'echo' as const
  const amber = 'info' as const
  const normal = 'out' as const

  return [
    ...logo.map((l) => line(amber, l)),
    line(dim, ''),
    line(dim, 'like "bear" but for your task list.'),
    line(dim, ''),
    line(dim, '────────────────────────────────────────'),
    line(dim, ''),
    line(dim, `version   0.1.0`),
    line(tasksKind, `tasks     [${tasksPending}] pending`),
    line(normal, `notes     [${notesSaved}] saved`),
    line(dim, `db        ${dbPath ?? 'unknown'}`),
    line(dim, ''),
    line(amber, 'type help to see all commands.'),
    line(amber, "type today to see what's due."),
    line(dim, 'or just start typing. pare doesn\'t mind waiting.'),
  ]
}

