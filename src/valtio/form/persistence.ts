import { snapshot } from 'valtio/vanilla'
import { subscribeToForm } from './registry.js'
import type {
  Form,
  FormDraftPersistence,
  PersistFormDraftOptions,
} from './types.js'

import { clone, equal, overlaps } from './values.js'

/** Persist an allowlist of dirty fields using an application-supplied store. */
export function persistFormDraft<T extends object>(
  form: Form<T>,
  options: PersistFormDraftOptions<T>,
): FormDraftPersistence {
  let disposed = false
  let restoring = true
  let restoreCancelled = false
  let applyingRestore = false
  let queue = Promise.resolve()
  const changedFields = new Set<string>()
  const initial = form.getSnapshot().values
  const initialState = form.getSnapshot()
  let lastObserved = initialState

  for (const key of options.fields) {
    if (
      Object.entries(initialState.fields).some(
        ([path, field]) =>
          overlaps(key, path) && (field.dirty || field.touched),
      )
    ) {
      changedFields.add(key)
    }
  }

  const report = (error: unknown) => {
    options.onError?.(error)
  }

  const enqueue = (action: () => void | Promise<void>) => {
    queue = queue.then(action).catch(report)
    return queue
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
      return enqueue(() => options.storage.removeItem(options.key))
    }

    const payload = JSON.stringify({ version: 1, savedAt: Date.now(), values })

    return enqueue(() => options.storage.setItem(options.key, payload))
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
      const stored = await options.storage.getItem(options.key)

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

      if (
        options.maxAgeMs !== undefined &&
        Date.now() - record.savedAt > options.maxAgeMs
      ) {
        await enqueue(() => options.storage.removeItem(options.key))
        return
      }

      const decoded = options.decode(record.values)

      applyingRestore = true
      for (const key of options.fields) {
        if (
          !disposed &&
          !changedFields.has(key) &&
          Object.hasOwn(decoded, key)
        ) {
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
    clear: () => {
      restoreCancelled = true
      restoring = false
      return enqueue(() => options.storage.removeItem(options.key))
    },
    dispose() {
      disposed = true
      unsubscribe()
    },
  }
}
