import { expect, test } from 'bun:test'
import { listAppCommands, runAppCommand } from 'onyxia/app-commands'
import { gallery, playGalleryEntry } from 'onyxia/gallery'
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

test('gallery preserves unregistered definitions and clearing rejects unfinished operations', async () => {
  const pending = Promise.withResolvers<string>()
  const read = boundary('read', async () => 'real')
  const demo = defineScenario({
    id: 'loading',
    setup({ mock }) {
      mock(read, () => pending.promise)
    },
  })

  const [entry] = gallery('app', {
    home: { title: 'Home', open: '/', kind: 'shot', scenario: demo },
  })

  expect(entry!.scenario).toBe(demo)

  const noop = async () => {}
  const driver = {
    open: async () => {
      expect(getScenarioSnapshot().id).toBe('loading')
    },
    tap: noop,
    wait: noop,
    command: noop,
    settle: noop,
    record: noop,
  }

  await expect(playGalleryEntry(entry!, driver)).rejects.toThrow('Missing scenario driver')
  try {
    await playGalleryEntry(entry!, { ...driver, activate: activateScenario })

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
    await expect(activateScenario('ready')).rejects.toThrow('Unknown')
    await resetScenario()
    expect(getScenarioSnapshot().id).toBe('ready')
  } finally {
    commands.dispose()
    registration.dispose()
    await clearScenario()
  }
})
