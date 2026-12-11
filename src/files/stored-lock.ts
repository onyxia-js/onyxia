import type { StoredBackend } from 'onyxia/files/stored-backend.js'

type LockMode = 'shared' | 'exclusive'

export type ReleaseStoredLock = () => void | Promise<void>

const lockPrefix = 'onyxia:files:'

function browserStoredLocks(backend: StoredBackend) {
  const { navigator } = globalThis as {
    navigator?: {
      locks?: {
        request(
          name: string,
          options: { mode: LockMode; ifAvailable: true },
          callback: (lock: object | null) => void | Promise<void>,
        ): Promise<void>
        query?(): Promise<{ held?: { name: string; mode: LockMode }[] }>
      }
    }
  }

  return backend.kind === 'web' ? navigator?.locks : undefined
}

export async function exclusiveStoredFiles(backend: StoredBackend) {
  const snapshot = await browserStoredLocks(backend)?.query?.()
  const files = new Set<string>()

  for (const lock of snapshot?.held ?? []) {
    if (lock.mode === 'exclusive' && lock.name.startsWith(lockPrefix)) {
      files.add(lock.name.slice(lockPrefix.length))
    }
  }

  return files
}

export async function lockStoredFile(
  backend: StoredBackend,
  uri: string,
  mode: LockMode,
): Promise<ReleaseStoredLock | undefined> {
  const locks = browserStoredLocks(backend)

  if (!locks) {
    return () => {}
  }

  const acquired = Promise.withResolvers<ReleaseStoredLock | undefined>()
  const released = Promise.withResolvers<void>()
  const request = locks.request(
    `${lockPrefix}${uri}`,
    { mode, ifAvailable: true },
    (lock) => {
      if (!lock) {
        acquired.resolve(undefined)
        return
      }

      acquired.resolve(() => {
        released.resolve()
        return request
      })

      return released.promise
    },
  )

  void request.catch(acquired.reject)
  return acquired.promise
}
