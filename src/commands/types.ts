export type LineKind = 'echo' | 'success' | 'error' | 'info' | 'out'
export type TerminalLine = { id: string; kind: LineKind; text: string }

export type Ctx = {
  now: () => Date
  doc?: {
    activeDocId: string | null
    hasUnsaved: boolean
    listDocs: () => Promise<Array<{ id: string; title: string; updatedAt: Date }>>
    createAndOpen: (title: string) => Promise<string>
    openDoc: (id: string) => Promise<boolean>
    save: (_silent: boolean) => Promise<void>
    discard: () => void
    close: () => void
  }
}

