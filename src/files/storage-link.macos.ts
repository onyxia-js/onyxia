import { FileManager } from 'one/macos/Foundation'

export async function appleStorageLinkChecker() {
  const manager = FileManager.default

  return (uri: string) => {
    const path = decodeURIComponent(new URL(uri).pathname)

    try {
      return manager.destinationOfSymbolicLink(path) !== undefined
    } catch {
      return false
    }
  }
}
