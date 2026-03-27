import { api } from './client'

export async function pushHistory(command: string): Promise<void> {
  await api.history.push({ command, executed_at: new Date().toISOString() })
}

export async function getHistory(limit = 100): Promise<string[]> {
  const rows = await api.history.list(limit)
  return rows.map((r) => String(r.command))
}

