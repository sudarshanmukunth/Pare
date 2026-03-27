export type Task = {
  id: number
  name: string
  due: string | null // ISO date (yyyy-MM-dd) in local time
  done: boolean
  createdAt: string // ISO
  doneAt: string | null // ISO
}

export type Note = {
  id: number
  text: string
  createdAt: string // ISO
}

