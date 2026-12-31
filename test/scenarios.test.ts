import { expect, test } from 'bun:test'
import { listAppCommands, runAppCommand } from 'onyxia/app-commands'
import {
  boundary,
  activateScenario,
  clearScenario,
  configureScenarios,
  defineScenario,
  delay,
  pending,
  sequence,
  resetScenario,
  registerScenarios,
  listScenarios,
  subscribeScenarios,
  getScenarioSnapshot,
} from 'onyxia/scenarios'

import { registerScenarioCommands } from 'onyxia/scenarios/app-commands'
import { activateScenario as activateFromCopy } from '../dist/scenarios/index.js'

test('commands own registration while the runtime owns state, composition and reset', async () => {
  let writes = 0
  const write = boundary('save', async () => ++writes)
  const read = boundary('read', async () => 'real')
  const base = defineScenario({
    id: 'sample',
    setup({ mock }) {
      mock(read, 'sample')
    },
  })

  const child = defineScenario({
    id: 'child',
    setup(context) {
      base.setup(context)

      const { mock } = context
      let count = 0

      mock(write, () => ++count)
      mock(read, () => String(count))
    },
  })

  const commands = registerScenarioCommands()
  const catalog = registerScenarios([base, child])

  try {
    expect((await runAppCommand('scenarios.run.child')).status).toBe('succeeded')
    expect(await write()).toBe(1)
    expect(await read()).toBe('1')
    expect(await runAppCommand('scenarios.list')).toMatchObject({
      status: 'succeeded',
      result: {
        scenarios: [
          { id: 'sample', active: false },
          { id: 'child', active: true },
        ],
      },
    })

    expect((await runAppCommand('scenarios.activate', { id: 'unknown' })).status).toBe('failed')
    expect(getScenarioSnapshot().id).toBe('child')
    expect((await runAppCommand('scenarios.reset')).status).toBe('succeeded')
    expect(await read()).toBe('0')
    await activateScenario(base)
    await expect(write()).rejects.toThrow('Unhandled boundary save')
    expect(writes).toBe(0)
    expect((await runAppCommand('scenarios.clear')).status).toBe('succeeded')
    expect(await read()).toBe('real')
    await activateScenario(child)
    catalog.dispose()
    expect(listAppCommands().some((c) => c.id === 'scenarios.run.child')).toBe(false)
    commands.dispose()
    expect(listAppCommands().some((c) => c.id === 'scenarios.activate')).toBe(false)
    expect(await read()).toBe('0')
  } finally {
    catalog.dispose()
    commands.dispose()
    await clearScenario()
  }
})

test('replacement interrupts setup, closes resources in reverse order and blocks fallback', async () => {
  const events: string[] = []
  const ready = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const call = boundary('read', async () => 'real')
  const first = defineScenario({
    id: 'first',
    async setup({ defer, signal }) {
      defer(() => {
        events.push('first cleanup')
      })

      defer(async () => {
        await release.promise
        events.push('second cleanup')
      })

      ready.resolve()
      await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve()))
    },
  })

  const next = defineScenario({
    id: 'next',
    setup({ mock }) {
      events.push('next')
      mock(call, 'next')
    },
  })

  try {
    const setup = activateScenario(first)

    await ready.promise

    const switched = activateScenario(next)

    await expect(call()).rejects.toThrow()
    release.resolve()
    await expect(setup).rejects.toThrow()
    await switched
    expect(events).toEqual(['second cleanup', 'first cleanup', 'next'])
    expect(await call()).toBe('next')
  } finally {
    release.resolve()
    await clearScenario()
  }
})

test('failed setup unwinds shared resources and does not poison later launches', async () => {
  const events: string[] = []
  const parent = defineScenario({
    id: 'base',
    setup({ defer }) {
      defer(() => {
        events.push('clean')
      })
    },
  })

  const broken = defineScenario({
    id: 'broken',
    setup(context) {
      parent.setup(context)
      throw Error('failed')
    },
  })

  try {
    await expect(activateScenario(broken)).rejects.toThrow('failed')
    expect(events).toEqual(['clean'])
    expect(getScenarioSnapshot()).toMatchObject({ status: 'failed', id: 'broken' })
    await expect(boundary('save', async () => true)()).rejects.toThrow('Blocked boundary save')
    await activateScenario(parent)
    expect(getScenarioSnapshot().status).toBe('active')
  } finally {
    await clearScenario()
  }
})

test('clearing a direct activation rejects unfinished operations', async () => {
  const pending = Promise.withResolvers<string>()
  const read = boundary('read', async () => 'real')
  const demo = defineScenario({
    id: 'loading',
    setup({ mock }) {
      mock(read, () => pending.promise)
    },
  })

  try {
    await activateScenario(demo)

    const result = read().catch((error) => error)

    await clearScenario()
    expect((await result).name).toBe('AbortError')
    pending.resolve('stale')
    expect(await read()).toBe('real')
  } finally {
    await clearScenario()
  }
})

test('cancelling setup rolls back, while aborting after commit keeps the scenario active', async () => {
  const demo = defineScenario({ id: 'demo', setup() {} })
  const before = new AbortController()
  const after = new AbortController()

  try {
    const starting = activateScenario(demo, before.signal)

    before.abort()
    await expect(starting).rejects.toThrow()
    expect(getScenarioSnapshot().status).toBe('failed')
    await activateScenario(demo, after.signal)
    after.abort()
    expect(getScenarioSnapshot().id).toBe('demo')
  } finally {
    await clearScenario()
  }
})

test('production builds must explicitly opt into the isolated test entry', () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      '-e',
      `
    import {configureScenarios,registerScenarios} from 'onyxia/scenarios'
    const config = configureScenarios({testBuild:true})
    registerScenarios([])
    config.dispose()
    registerScenarios([])
  `,
    ],
    { env: { ...process.env, NODE_ENV: 'production' } },
  )

  expect(result.exitCode).not.toBe(0)
  expect(result.stderr.toString()).toContain('Scenarios require a development or test build')
})

test('application setup, helpers, lifecycle and cleanup are scoped to each activation', async () => {
  const read = boundary('feed.read', async () => 'live')
  const wait = boundary('feed.wait', async () => 'live')
  const slow = boundary('feed.slow', async () => 'live')
  const responses = sequence(new Error('offline'), 'stories')
  const events: string[] = []
  const unsubscribe = subscribeScenarios(() => events.push(getScenarioSnapshot().status))
  const config = configureScenarios({
    setup({ mock, defer }) {
      events.push('app')
      mock(read, 'default')
      defer(() => {
        events.push('release app')
      })
    },
  })

  const demo = defineScenario({
    id: 'feed',
    setup({ mock, defer }) {
      events.push('feature')
      mock(read, responses)
      mock(wait, pending())
      mock(slow, delay(1, 'loaded'))
      defer(() => {
        events.push('release feature')
      })
    },
  })

  try {
    await activateScenario(demo)
    expect(getScenarioSnapshot()).toBe(getScenarioSnapshot())
    await expect(read()).rejects.toThrow('offline')
    expect(await read()).toBe('stories')
    expect(await read()).toBe('stories')
    expect(await slow()).toBe('loaded')

    const loading = wait().catch((error) => error)

    await resetScenario()
    expect((await loading).name).toBe('AbortError')
    await expect(read()).rejects.toThrow('offline')
    await clearScenario()
    expect(events).toEqual([
      'activating',
      'app',
      'feature',
      'active',
      'activating',
      'release feature',
      'release app',
      'app',
      'feature',
      'active',
      'clearing',
      'release feature',
      'release app',
      'idle',
    ])
  } finally {
    unsubscribe()
    config.dispose()
    await clearScenario()
  }
})

test('registrations are atomic, disposable and independent of active definitions', async () => {
  expect(() => boundary('   ', async () => 0)).toThrow('name')

  const demo = defineScenario({ id: 'ready', setup() {} })

  expect(() => registerScenarios([demo, demo])).toThrow('Duplicate')
  expect(listScenarios()).toEqual([])

  const registration = registerScenarios([demo])
  const commands = registerScenarioCommands()

  try {
    expect((await runAppCommand('scenarios.activate', { id: 'ready' })).status).toBe('succeeded')
    registration.dispose()
    await registration.disposeAndClearOwned()
    await expect(activateScenario('ready')).rejects.toThrow('Unknown')
    await resetScenario()
    expect(getScenarioSnapshot().id).toBe('ready')
  } finally {
    commands.dispose()
    registration.dispose()
    await clearScenario()
  }
})

test.each(['id', 'definition'])(
  'owned disposal waits for cleanup after activation by %s across copies',
  async (mode) => {
    const release = Promise.withResolvers<void>()
    let cleanups = 0
    const demo = defineScenario({
      id: 'owned',
      setup({ defer }) {
        defer(async () => {
          await release.promise
          cleanups++
        })
      },
    })

    const catalog = registerScenarios([demo])

    try {
      expect(activateFromCopy).not.toBe(activateScenario)
      await activateFromCopy(mode === 'id' ? demo.id : demo)

      const clearing = catalog.disposeAndClearOwned()

      expect(getScenarioSnapshot()).toMatchObject({ status: 'clearing', scenarios: [] })
      catalog.dispose()
      release.resolve()
      await clearing
      await catalog.disposeAndClearOwned()
      expect(cleanups).toBe(1)
      expect(getScenarioSnapshot().status).toBe('idle')
    } finally {
      release.resolve()
      catalog.dispose()
      await clearScenario()
    }
  },
)

test.each(['unrelated', 'same'])(
  'owned disposal preserves another definition with %s ID',
  async (id) => {
    const catalog = registerScenarios([{ id: 'same', setup() {} }])
    const read = boundary('read', async () => 'live')

    try {
      await activateScenario({
        id,
        setup({ mock }) {
          mock(read, 'replacement')
        },
      })

      await catalog.disposeAndClearOwned()
      expect(listScenarios()).toEqual([])
      expect(await read()).toBe('replacement')
    } finally {
      catalog.dispose()
      await clearScenario()
    }
  },
)

test.each(['unrelated', 'same'])(
  'disposing pending setup preserves a listener replacement with %s ID',
  async (id) => {
    const ready = Promise.withResolvers<void>()
    const events: string[] = []
    const catalog = registerScenarios([
      {
        id: 'same',
        async setup({ defer, signal }) {
          defer(() => {
            events.push('cleanup')
          })

          ready.resolve()
          await new Promise<void>((resolve) => signal.addEventListener('abort', () => resolve()))
        },
      },
    ])

    let replacing = false
    let replacement: Promise<void> | undefined
    const stop = subscribeScenarios(() => {
      const { status, scenarios } = getScenarioSnapshot()

      events.push(status)
      if (!scenarios.length && !replacing) {
        replacing = true
        replacement = activateScenario({
          id,
          setup() {
            events.push('setup')
          },
        })
      }
    })

    try {
      const activation = activateScenario('same')

      await ready.promise

      const clearing = catalog.disposeAndClearOwned()

      await expect(activation).rejects.toThrow()
      await clearing
      await replacement
      await catalog.disposeAndClearOwned()
      expect(events).toEqual(['activating', 'clearing', 'activating', 'cleanup', 'setup', 'active'])
      expect(getScenarioSnapshot()).toMatchObject({ status: 'active', id })
    } finally {
      stop()
      catalog.dispose()
      await clearScenario()
    }
  },
)

test('owned disposal cancels queued activation before setup can run', async () => {
  let setups = 0
  const catalog = registerScenarios([
    {
      id: 'queued',
      setup() {
        setups++
      },
    },
  ])

  try {
    const activation = activateScenario('queued')
    const clearing = catalog.disposeAndClearOwned()

    await expect(activation).rejects.toMatchObject({ name: 'AbortError' })
    await clearing
    expect(setups).toBe(0)
    expect(getScenarioSnapshot()).toMatchObject({ status: 'idle', scenarios: [] })
  } finally {
    catalog.dispose()
    await clearScenario()
  }
})

test('owned disposal preserves setup cancellation and rollback errors after abort', async () => {
  const controller = new AbortController()
  const failure = new Error('rollback failed')
  const catalog = registerScenarios([
    {
      id: 'aborted',
      setup({ defer }) {
        defer(() => {
          throw failure
        })

        controller.abort()
      },
    },
  ])

  try {
    const error = await activateScenario('aborted', controller.signal).catch((error) => error)

    expect(error).toBeInstanceOf(AggregateError)
    expect(error.errors[0].name).toBe('AbortError')
    expect(error.errors[1].errors).toEqual([failure])
    await catalog.disposeAndClearOwned()
    expect(getScenarioSnapshot()).toMatchObject({ status: 'failed', scenarios: [] })
    expect(getScenarioSnapshot().error).toBe(error)
  } finally {
    catalog.dispose()
    await clearScenario()
  }
})

test('owned disposal reports teardown failure and repeat disposal leaves the failure intact', async () => {
  const failure = new Error('release failed')
  const catalog = registerScenarios([
    {
      id: 'broken',
      setup({ defer }) {
        defer(() => {
          throw failure
        })
      },
    },
  ])

  try {
    await activateScenario('broken')
    await expect(catalog.disposeAndClearOwned()).rejects.toThrow('Scenario cleanup failed')
    await catalog.disposeAndClearOwned()

    const { status, error, scenarios } = getScenarioSnapshot()

    expect(status).toBe('failed')
    expect(scenarios).toEqual([])
    expect(error).toBeInstanceOf(AggregateError)
    expect((error as AggregateError).errors).toEqual([failure])
  } finally {
    catalog.dispose()
    await clearScenario()
  }
})

test('draft retry isolates live storage, resets fixtures and restores the receiver', async () => {
  const calls: unknown[][] = []
  const storage = Object.freeze({
    async read(key: string): Promise<string | null> {
      calls.push([this, key])
      return 'original'
    },
    async write(key: string, value: string) {
      calls.push([this, key, value])
    },
    async remove(key: string) {
      calls.push([this, key])
    },
  })

  const drafts = boundary('onboarding.drafts', storage)
  const retry = defineScenario({
    id: 'onboarding.draftRetry',
    setup({ mock }) {
      const data = new Map<string, string>()
      let unavailable = true

      mock(drafts, {
        read(key) {
          if (unavailable) {
            unavailable = false
            throw new Error('Draft unavailable')
          }

          return data.get(key) ?? null
        },
        write(key, value) {
          data.set(key, value)
        },
        remove(key) {
          data.delete(key)
        },
      })
    },
  })

  try {
    await activateScenario(retry)
    await expect(drafts.read('a')).rejects.toThrow('Draft unavailable')
    expect(await drafts.read('a')).toBeNull()
    await drafts.write('a', 'sample')
    expect(await drafts.read('a')).toBe('sample')
    await drafts.write('b', 'other')
    await drafts.remove('a')
    expect(await drafts.read('a')).toBeNull()
    expect(await drafts.read('b')).toBe('other')
    await resetScenario()
    await expect(drafts.read('b')).rejects.toThrow('Draft unavailable')
    expect(await drafts.read('b')).toBeNull()
    expect(calls).toEqual([])
  } finally {
    await clearScenario()
  }

  expect(await drafts.read('a')).toBe('original')
  await drafts.write('a', 'live')
  await drafts.remove('a')
  expect(calls).toEqual([
    [storage, 'a'],
    [storage, 'a', 'live'],
    [storage, 'a'],
  ])

  for (const call of calls) {
    expect(call[0]).toBe(storage)
  }
})

test('partial mocks compose by identity and reject unhandled methods without fallback', async () => {
  let calls = 0
  const live = {
    async read() {
      calls++
      return 'original'
    },
    async write() {
      calls++
    },
    async remove() {
      calls++
    },
  }

  const drafts = boundary('drafts', live)
  const other = boundary('drafts', live)
  const config = configureScenarios({
    setup({ mock }) {
      mock(drafts, { read: 'default' })
    },
  })

  try {
    await activateScenario({
      id: 'partial',
      setup({ mock }) {
        mock(drafts.read, () => 'individual')

        const invalid = { read: 'bad', missing: 'response' }

        expect(() => mock(drafts, invalid)).toThrow('Unknown scenario method: missing')
      },
    })

    expect(await drafts.read()).toBe('individual')
    await expect(drafts.write()).rejects.toThrow('Unhandled boundary drafts.write in partial')
    await expect(drafts.remove()).rejects.toThrow('Unhandled boundary drafts.remove in partial')
    await expect(other.read()).rejects.toThrow('Unhandled boundary drafts.read in partial')
    await activateScenario({
      id: 'replacement',
      setup({ mock }) {
        mock(drafts.read, 'first')
        mock(drafts, { read: 'last' })
        mock(drafts, { write: undefined })
      },
    })

    expect(await drafts.read()).toBe('last')
    expect(await drafts.write()).toBeUndefined()
    expect(calls).toBe(0)
  } finally {
    config.dispose()
    await clearScenario()
  }
})

test('group responders bind independently and abort with the session', async () => {
  const load = async () => 'live'
  const api = boundary('api', { first: load, second: load, wait: load, slow: load })
  const steps = sequence('a', 'b')
  const demo = defineScenario({
    id: 'responses',
    setup({ mock }) {
      mock(api, { first: steps, second: steps, wait: pending(), slow: delay(5000, 'done') })
    },
  })

  try {
    await activateScenario(demo)
    for (const transition of [resetScenario, () => activateScenario(demo), clearScenario]) {
      expect(await api.first()).toBe('a')
      expect(await api.first()).toBe('b')
      expect(await api.second()).toBe('a')

      const waiting = api.wait().catch((error) => error.name)
      const slow = api.slow().catch((error) => error.name)
      const changing = transition()

      await expect(api.first()).rejects.toThrow('Blocked boundary api.first')
      await changing
      expect(await waiting).toBe('AbortError')
      expect(await slow).toBe('AbortError')
    }
  } finally {
    await clearScenario()
  }
})

test('group validation rejects unsupported shapes without reading getters', () => {
  let calls = 0
  class Client {
    async read() {}
  }

  const getter = {
    get read() {
      calls++
      return async () => 'live'
    },
  }

  for (const invalid of [
    {},
    new Client(),
    getter,
    { nested: {} },
    { [Symbol()]: async () => 1 },
    Object.defineProperty({}, 'read', { value: async () => 1 }),
  ]) {
    expect(() => boundary('invalid', invalid as never)).toThrow()
  }

  expect(calls).toBe(0)
})
