export type Task = {
  id: string
  name: string
  due?: Date
  done: boolean
  createdAt: Date
  completedAt?: Date
}

export type Note = {
  id: string
  content: string
  tags: string[]
  createdAt: Date
}

export type Doc = {
  id: string
  title: string
  content: string
  createdAt: Date
  updatedAt: Date
}

