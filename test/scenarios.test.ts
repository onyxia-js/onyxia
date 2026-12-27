import { expect, test } from 'bun:test'
import { listAppCommands, runAppCommand } from 'onyxia/app-commands'
import { gallery, playGalleryEntry } from 'onyxia/gallery'
import { boundary, createScenarioRuntime, defineScenario } from 'onyxia/scenarios'
import { registerScenarioCommands } from 'onyxia/scenarios/app-commands'

test('commands own registration while the runtime owns state, inheritance and reset', async () => {
  let writes = 0
  const write = boundary(async () => ++writes, 'save')
  const read = boundary(async () => 'real')
  const base = defineScenario({
    id: 'sample',
    setup({ mock }) {
      mock(read, 'sample')
    },
  })

  const child = defineScenario({
    id: 'child',
    extends: base,
    setup({ mock }) {
      let count = 0

      mock(write, () => ++count)
      mock(read, () => String(count))
    },
  })

  const runtime = createScenarioRuntime({ scenarios: [base, child] })
  const commands = registerScenarioCommands(runtime)

  try {
    expect((await runAppCommand('scenarios.activate', { id: 'child' })).status).toBe('succeeded')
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
    expect(runtime.activeId).toBe('child')
    expect((await runAppCommand('scenarios.reset')).status).toBe('succeeded')
    expect(await read()).toBe('0')
    await runtime.activate(base)
    await expect(write()).rejects.toThrow('Unhandled boundary save')
    expect(writes).toBe(0)
    expect((await runAppCommand('scenarios.clear')).status).toBe('succeeded')
    expect(await read()).toBe('real')
    await runtime.activate(child)
    commands.dispose()
    expect(listAppCommands().some((c) => c.id === 'scenarios.activate')).toBe(false)
    expect(await read()).toBe('0')
  } finally {
    commands.dispose()
    await runtime.clear()
  }
})

test('replacement interrupts setup, closes resources in reverse order and blocks fallback', async () => {
  const events: string[] = []
  const ready = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const call = boundary(async () => 'real')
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

  const runtime = createScenarioRuntime({ scenarios: [first, next] })

  try {
    const setup = runtime.activate(first)

    await ready.promise

    const switched = runtime.activate(next)

    await expect(call()).rejects.toThrow()
    release.resolve()
    await expect(setup).rejects.toThrow()
    await switched
    expect(events).toEqual(['second cleanup', 'first cleanup', 'next'])
    expect(await call()).toBe('next')
  } finally {
    release.resolve()
    await runtime.clear()
  }
})

test('failed setup unwinds parent resources and does not poison later launches', async () => {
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
    extends: parent,
    setup() {
      throw Error('failed')
    },
  })

  const runtime = createScenarioRuntime({ scenarios: [parent, broken] })

  try {
    await expect(runtime.activate(broken)).rejects.toThrow('failed')
    expect(events).toEqual(['clean'])
    expect(runtime.activeId).toBeNull()
    await runtime.activate(parent)
    await expect(createScenarioRuntime({ scenarios: [broken] }).activate(broken)).rejects.toThrow(
      'Another',
    )
  } finally {
    await runtime.clear()
  }
})

test('gallery sends only the ID and clearing rejects unfinished operations', async () => {
  const pending = Promise.withResolvers<string>()
  const read = boundary(async () => 'real')
  const demo = defineScenario({
    id: 'loading',
    setup({ mock }) {
      mock(read, () => pending.promise)
    },
  })

  const runtime = createScenarioRuntime({ scenarios: [demo] })
  const [entry] = gallery('app', {
    home: { title: 'Home', open: '/', kind: 'shot', scenario: demo },
  })

  expect(entry!.scenario).toBe('loading')

  const noop = async () => {}
  const driver = {
    open: async () => {
      expect(runtime.activeId).toBe('loading')
    },
    tap: noop,
    wait: noop,
    command: noop,
    settle: noop,
    record: noop,
  }

  await expect(playGalleryEntry(entry!, driver)).rejects.toThrow('Missing scenario driver')
  try {
    await playGalleryEntry(entry!, { ...driver, activate: runtime.activate })

    const result = read().catch((error) => error)

    await runtime.clear()
    expect((await result).name).toBe('AbortError')
    pending.resolve('stale')
    expect(await read()).toBe('real')
  } finally {
    await runtime.clear()
  }
})

test('cancelling setup rolls back, while aborting after commit keeps the scenario active', async () => {
  const demo = defineScenario({ id: 'demo', setup() {} })
  const runtime = createScenarioRuntime({ scenarios: [demo] })
  const before = new AbortController()
  const after = new AbortController()

  try {
    const starting = runtime.activate(demo, before.signal)

    before.abort()
    await expect(starting).rejects.toThrow()
    expect(runtime.activeId).toBeNull()
    await runtime.activate(demo, after.signal)
    after.abort()
    expect(runtime.activeId).toBe('demo')
  } finally {
    await runtime.clear()
  }
})

test('production builds must explicitly opt into the isolated test entry', () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      '-e',
      `
    import {createScenarioRuntime} from 'onyxia/scenarios'
    createScenarioRuntime({scenarios:[],testBuild:true})
    createScenarioRuntime({scenarios:[]})
  `,
    ],
    { env: { ...process.env, NODE_ENV: 'production' } },
  )

  expect(result.exitCode).not.toBe(0)
  expect(result.stderr.toString()).toContain('Scenarios require a development or test build')
})
