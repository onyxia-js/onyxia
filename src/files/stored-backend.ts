import type { SaveWriter } from 'onyxia/files/index.js'

export interface StoredTarget {
  name: string
  uri: string
  createWritable(
    signal?: AbortSignal,
    onOutputAttempt?: () => void,
  ): Promise<SaveWriter>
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
