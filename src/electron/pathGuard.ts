import fs from 'fs'
import path from 'path'
import { app } from 'electron'

export function defaultWorkspaceRoot(profileId = 'default'): string {
  return path.join(app.getPath('userData'), 'pare', 'users', profileId, 'workspace')
}

function canonical(p: string): string {
  return path.resolve(path.normalize(p))
}

export function ensureInsideWorkspace(root: string, userPath = ''): string {
  const base = canonical(root)
  const target = canonical(path.join(base, userPath))
  if (target !== base && !target.startsWith(`${base}${path.sep}`)) {
    throw new Error('path escapes workspace root')
  }
  return target
}

export function ensureWorkspace(root: string): string {
  const resolved = canonical(root)
  fs.mkdirSync(resolved, { recursive: true })
  return resolved
}

