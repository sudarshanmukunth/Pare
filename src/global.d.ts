type SqlParams = unknown[]

interface ElectronApi {
  db: {
    run: (sql: string, params?: SqlParams) => Promise<unknown>
    get: (sql: string, params?: SqlParams) => Promise<unknown>
    all: (sql: string, params?: SqlParams) => Promise<unknown[]>
  }
  getDbPath: () => Promise<string>
}

declare global {
  interface Window {
    electron: ElectronApi
  }
}

export {}
