import { db } from './client'

type HistoryRow = { command: string }

export async function pushHistory(command: string): Promise<void> {
  await db.run('INSERT INTO command_history (command, executed_at) VALUES (?, ?)', [command, new Date().toISOString()])
}

export async function getHistory(limit = 100): Promise<string[]> {
  const rows = await db.all<HistoryRow>('SELECT command FROM command_history ORDER BY executed_at DESC LIMIT ?', [limit])
  return rows.map((r) => String(r.command))
}

