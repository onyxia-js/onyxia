import { expect, test } from 'bun:test'
import { createProjection, snapshot, subscribe } from 'onyxia/valtio'

function createSource<State extends object>(initial: State) {
  let state = initial
  const listeners = new Set<() => void>()

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    write(next: State) {
      state = next
      for (const listener of listeners) {
        listener()
      }

      return listeners.size
    },
  }
}

test('projects source changes, forwards writes, and unsubscribes on disposal', async () => {
  const initial = { form: { value: 'a', valid: false } }
  const source = createSource(initial)
  const projection = createProjection(source)
  const form$ = projection.state$.form
  const observed: (typeof form$)[] = []
  const unsubscribe = subscribe(form$, () => {
    observed.push({ ...form$ })
  })

  const replacement = { form: { value: 'b', valid: true } }

  expect(projection.write(replacement)).toBe(1)
  expect(projection.state$.form).toBe(form$)
  expect(snapshot(projection.state$)).toEqual(replacement)
  expect(initial.form.value).toBe('a')
  await Promise.resolve()
  expect(observed).toEqual([replacement.form])

  source.write({ form: { ...replacement.form } })
  await Promise.resolve()
  expect(observed).toHaveLength(1)

  replacement.form.value = 'pending'
  expect(form$.value).toBe('b')
  source.write(replacement)
  expect(form$.value).toBe('pending')

  unsubscribe()
  projection.dispose()
  projection.dispose()
  expect(source.write(initial)).toBe(0)
  expect(form$.value).toBe('pending')
  expect(() => projection.write(initial)).toThrow('disposed')
})

test('preserves keyed object identity across reorders and handles deletions and sparse arrays', async () => {
  type Item = { id: string; value: number; optional?: boolean }
  const source = createSource<Item[]>([
    { id: 'a', value: 1, optional: true },
    { id: 'b', value: 2 },
    { id: 'c', value: 3 },
  ])

  const { state$, dispose } = createProjection(source, {
    getArrayItemKey: (item) => (item as Item).id,
  })

  const [a$, b$, c$] = state$
  const observed: number[] = []
  const unsubscribe = subscribe(a$, () => observed.push(a$.value))

  const next = new Array<Item>(4)

  next[0] = { id: 'b', value: 2 }
  next[2] = { id: 'a', value: 10 }

  source.write(next)

  expect(state$[0]).toBe(b$)
  expect(state$[2]).toBe(a$)
  expect(Object.hasOwn(a$, 'optional')).toBe(false)
  expect(Object.hasOwn(state$, 1)).toBe(false)
  expect(state$).toHaveLength(4)
  expect(c$.value).toBe(3)
  await Promise.resolve()
  expect(observed).toEqual([10])

  expect(() =>
    source.write([
      { id: 'a', value: 99 },
      { id: 'a', value: 100 },
    ]),
  ).toThrow('duplicate item key')

  expect(a$.value).toBe(10)
  expect(state$[0]).toBe(b$)

  source.write([{ id: 'a', value: 11 }])
  expect(state$[0]).toBe(a$)
  expect(state$).toHaveLength(1)
  unsubscribe()
  dispose()
})

test('validates a full tree before applying changes and can recover on the next notification', () => {
  const source = createSource<{ count: number; child: object }>({
    count: 0,
    child: {},
  })

  const { state$, dispose } = createProjection(source)
  const child = { self: {} }

  child.self = child

  expect(() => source.write({ count: 1, child })).toThrow('cycles')
  expect(state$.count).toBe(0)
  expect(() => source.write({ count: 1, child: new Date() })).toThrow(
    'plain objects',
  )

  expect(state$.count).toBe(0)
  source.write({ count: 2, child: { value: true } })
  expect(snapshot(state$)).toEqual({ count: 2, child: { value: true } })
  dispose()
})

test('applies the newest source update after a reentrant synchronous observer', () => {
  const source = createSource({ first: 0, second: 0 })
  const { state$, dispose } = createProjection(source)
  const unsubscribe = subscribe(
    state$,
    () => {
      if (state$.first === 1 && state$.second === 0) {
        source.write({ first: 2, second: 2 })
      }
    },
    true,
  )

  source.write({ first: 1, second: 1 })

  expect(snapshot(state$)).toEqual({ first: 2, second: 2 })
  unsubscribe()
  dispose()
})

test('reads changes made while subscribing and detaches on failed setup', () => {
  let value = 0
  let unsubscribed = false
  const source = {
    getSnapshot: () => ({ value }),
    subscribe(listener: () => void) {
      value = 1
      listener()
      return () => {
        unsubscribed = true
      }
    },
    write() {},
  }

  const projection = createProjection(source)

  expect(projection.state$.value).toBe(1)

  expect(() =>
    createProjection({
      ...source,
      getSnapshot: () => ({ date: new Date() }),
    }),
  ).toThrow('plain objects')

  expect(unsubscribed).toBe(true)
  projection.dispose()
})
