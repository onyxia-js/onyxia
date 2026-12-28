import { snapshot } from 'valtio/vanilla'
import { subscribeToForm } from './registry.js'
import type {
  Form,
  FormDraftStorage,
  FormDraftPersistence,
  PersistFormDraftOptions,
} from './types.js'

import { clone, equal, leaves, overlaps, parts, read, write } from './values.js'

// A subscription can end while its storage adapter is still writing.
const writes = new WeakMap<FormDraftStorage, Map<string, Promise<void>>>()

/** Persist an allowlist of dirty fields using an application-supplied store. */
export function persistFormDraft<T extends object>(
  form: Form<T>,
  options: PersistFormDraftOptions<T>,
): FormDraftPersistence {
  let disposed = false
  let restoring = true
  let restoreCancelled = false
  let applyingRestore = false
  const { storage, key: storageKey } = options
  const pending = writes.get(storage) ?? new Map<string, Promise<void>>()

  writes.set(storage, pending)

  let lastWrite = Promise.resolve()
  const changedFields = new Set<string>()
  const initial = form.getSnapshot().values
  const initialState = form.getSnapshot()
  let lastObserved = initialState

  for (const key of options.fields) {
    if (
      Object.entries(initialState.fields).some(
        ([path, field]) => overlaps(key, path) && (field.dirty || field.touched),
      )
    ) {
      changedFields.add(key)
    }
  }

  const report = (error: unknown) => {
    options.onError?.(error)
  }

  const enqueue = (action: () => void | Promise<void>) => {
    lastWrite = (pending.get(storageKey) ?? Promise.resolve()).then(action)

    const tail = lastWrite.catch(report)

    pending.set(storageKey, tail)
    void tail.then(() => {
      if (pending.get(storageKey) === tail) {
        pending.delete(storageKey)
      }
    })

    return lastWrite
  }

  function save() {
    const current = form.getSnapshot()
    const values: Record<string, unknown> = {}

    for (const key of options.fields) {
      if (
        current.fields[key]?.dirty ||
        Object.entries(current.fields).some(
          ([path, field]) => path.startsWith(`${key}.`) && field.dirty,
        )
      ) {
        values[key] = clone((current.values as Record<string, unknown>)[key])
      }
    }

    if (!Object.keys(values).length) {
      return enqueue(() => storage.removeItem(storageKey))
    }

    // JSON omits undefined properties. Restore them before running the app decoder.
    const cleared = leaves(values).filter((path) => read(values, path) === undefined)
    const payload = JSON.stringify({
      version: 1,
      savedAt: Date.now(),
      values,
      cleared: cleared.length ? cleared : undefined,
    })

    return enqueue(() => storage.setItem(storageKey, payload))
  }

  const unsubscribe = subscribeToForm(form, () => {
    if (disposed || applyingRestore) {
      return
    }

    const current = form.getSnapshot()
    const changedDraft = options.fields.some(
      (key) =>
        !equal(
          (current.values as Record<string, unknown>)[key],
          (lastObserved.values as Record<string, unknown>)[key],
        ) || current.fields[key]?.dirty !== lastObserved.fields[key]?.dirty,
    )

    lastObserved = current
    if (restoring) {
      for (const key of options.fields) {
        if (
          !equal(
            (initial as Record<string, unknown>)[key],
            (snapshot(form.values) as Record<string, unknown>)[key],
          ) ||
          Object.entries(current.fields).some(
            ([path, field]) => overlaps(key, path) && field.touched,
          )
        ) {
          changedFields.add(key)
        }
      }
    } else if (changedDraft) {
      void save()
    }
  })

  const ready = (async () => {
    try {
      const prior = pending.get(storageKey)

      if (prior) {
        await prior
      }

      if (disposed || restoreCancelled) {
        return
      }

      const stored = await storage.getItem(storageKey)

      if (disposed || restoreCancelled || stored === null) {
        return
      }

      const record: unknown = JSON.parse(stored)

      if (
        !record ||
        typeof record !== 'object' ||
        !('version' in record) ||
        record.version !== 1 ||
        !('savedAt' in record) ||
        typeof record.savedAt !== 'number' ||
        !Number.isFinite(record.savedAt) ||
        !('values' in record)
      ) {
        throw new Error('Invalid stored form draft')
      }

      if (options.maxAgeMs !== undefined && Date.now() - record.savedAt > options.maxAgeMs) {
        // A different editor can finish saving while this read is in flight.
        await enqueue(async () => {
          if ((await storage.getItem(storageKey)) === stored) {
            await storage.removeItem(storageKey)
          }
        }).catch(() => {})

        return
      }

      if ('cleared' in record) {
        if (!Array.isArray(record.cleared) || !record.values || typeof record.values !== 'object') {
          throw new Error('Invalid stored form draft')
        }

        for (const path of record.cleared) {
          if (typeof path !== 'string') {
            throw new Error('Invalid cleared field')
          }

          const [key] = parts(path)

          if (!options.fields.some((field) => field === key)) {
            continue
          }

          // JSON writes undefined array entries as null and omits object properties.
          const parent = path.includes('.')
            ? read(record.values, path.slice(0, path.lastIndexOf('.')))
            : record.values

          if (Array.isArray(parent) && read(record.values, path) !== null) {
            throw new Error('Invalid cleared array entry')
          }

          write(record.values, path, undefined)
        }
      }

      const decoded = options.decode(record.values)

      applyingRestore = true
      for (const key of options.fields) {
        if (!disposed && !changedFields.has(key) && Object.hasOwn(decoded, key)) {
          ;(form.values as Record<string, unknown>)[key] = clone(decoded[key])
        }
      }
    } catch (error) {
      report(error)
    } finally {
      applyingRestore = false
      lastObserved = form.getSnapshot()
      restoring = false
      if (!disposed && !restoreCancelled && changedFields.size) {
        void save()
      }
    }
  })()

  return {
    ready,
    async flush() {
      if (restoring) {
        await ready
      }

      await lastWrite
    },
    clear: () => {
      restoreCancelled = true
      restoring = false
      return enqueue(() => storage.removeItem(storageKey))
    },
    dispose() {
      disposed = true
      unsubscribe()
    },
  }
}
