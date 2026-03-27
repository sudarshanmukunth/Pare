type SqlParams = unknown[]
const { electron } = window

export const db = {
  run: (sql: string, params?: SqlParams) => electron.db.run(sql, params ?? []),
  get: <T>(sql: string, params?: SqlParams) => electron.db.get(sql, params ?? []) as Promise<T | undefined>,
  all: <T>(sql: string, params?: SqlParams) => electron.db.all(sql, params ?? []) as Promise<T[]>,
}

export const getDbPath = (): Promise<string> => electron.getDbPath()

