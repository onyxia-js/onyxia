import type { ComponentType, ReactNode } from 'react'

export type Entry = {
  id: string
  groupId: string
  group: string
  name: string
  source: string
  line: number
  exportName: string
  load: () => Promise<Record<string, unknown>>
}

export type Catalog = {
  Setup: ComponentType<{ children?: ReactNode }>
  previews: Entry[]
}
