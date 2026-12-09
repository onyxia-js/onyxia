import type { StoredBackend } from './stored-backend.ts'

type LockMode = 'shared' | 'exclusive'

export type ReleaseStoredLock = () => void | Promise<void>

export async function lockStoredFile(
  backend: StoredBackend,
  uri: string,
  mode: LockMode,
): Promise<ReleaseStoredLock | undefined> {
  const { navigator } = globalThis as {
    navigator?: {
      locks?: {
        request(
          name: string,
          options: { mode: LockMode; ifAvailable: true },
          callback: (lock: object | null) => void | Promise<void>,
        ): Promise<void>
      }
    }
  }

  const locks = backend.kind === 'web' ? navigator?.locks : undefined

  if (!locks) {
    return () => {}
  }

  const acquired = Promise.withResolvers<ReleaseStoredLock | undefined>()
  const released = Promise.withResolvers<void>()
  const request = locks.request(
    `onyxia:files:${uri}`,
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
