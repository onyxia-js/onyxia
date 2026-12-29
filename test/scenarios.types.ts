import { boundary, delay, pending, sequence, type ScenarioContext } from 'onyxia/scenarios'

interface DraftStorage {
  read(key: string): Promise<string | null>
  write(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

declare const storage: DraftStorage
declare const mock: ScenarioContext['mock']
const drafts = boundary('onboarding.drafts', storage)
const adapter: DraftStorage = drafts
const read: Promise<string | null> = drafts.read('draft')

mock(drafts, {
  read(key) {
    return key.toUpperCase()
  },
  write(key, value) {
    key.concat(value)
  },
  remove: pending(),
})

mock(drafts, { read: sequence(null, 'ok'), write: undefined })
mock(drafts.read, () => null)
mock(drafts, { read: delay(5, null) })
mock(
  boundary('load', async (id: number) => id),
  (id) => id + 1,
)

// @ts-expect-error The adapter is not a mock argument.
mock(drafts, { write: (_storage: DraftStorage, key: string, value: string) => {} })
// @ts-expect-error Invalid read result.
mock(drafts, { read: () => 42 })
// @ts-expect-error Wrong responder type.
mock(drafts, { read: delay(5, false) })
// @ts-expect-error Unknown method.
mock(drafts, { save: pending() })
// @ts-expect-error Unwrapped adapter.
mock(adapter, { read: null })
// @ts-expect-error Missing value.
drafts.write('key')
// @ts-expect-error Wrong individual response.
mock(drafts.read, false)
// @ts-expect-error Synchronous method.
boundary('sync', { read: () => 1 })
// @ts-expect-error Synchronous function.
boundary('sync', () => 1)
// @ts-expect-error An empty adapter has no methods.
boundary('empty', {})
// @ts-expect-error Diagnostic names require string keys.
boundary('symbols', { [Symbol()]: async () => 1 })
