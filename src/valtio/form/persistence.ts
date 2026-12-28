import { snapshot } from 'valtio/vanilla'
import { subscribeToForm } from './registry.js'
import type {
  Form,
  FormDraftStorage,
  FormDraftPersistence,
  PersistFormDraftOptions,
} from './types.js'

import { clone, equal, overlaps } from './values.js'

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
    const cleared = Object.keys(values).filter((key) => values[key] === undefined)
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
        await enqueue(() => storage.removeItem(storageKey)).catch(() => {})
        return
      }

      if ('cleared' in record) {
        if (!Array.isArray(record.cleared) || !record.values || typeof record.values !== 'object') {
          throw new Error('Invalid stored form draft')
        }

        for (const key of options.fields) {
          if (record.cleared.includes(key)) {
            Object.defineProperty(record.values, key, { value: undefined, enumerable: true })
          }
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
