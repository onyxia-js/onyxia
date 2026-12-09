import type { SaveWriter } from './index.ts'

export interface StoredTarget {
  name: string
  uri: string
  write(bytes: Uint8Array): Promise<void>
  createWritable(): Promise<SaveWriter>
}

export interface StoredBackend {
  directory: { uri: string }
  kind: 'web' | 'native' | 'linux'
  file(id: string): StoredTarget
  getInfo(uri: string): Promise<{
    exists: boolean
    isDirectory: boolean
    size?: number
  }>
  readDirectory?: (
    uri: string,
  ) => Promise<{ name: string; uri: string; isDirectory: boolean }[]>
  delete(uri: string): Promise<void>
}
