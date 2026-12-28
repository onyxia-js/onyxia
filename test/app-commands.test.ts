import { expect, test } from 'bun:test'
import {
  attachAppCommandHandler,
  attachEffectHandler,
  defineAppCommand,
  defineEffect,
  appCommandsRevision,
  listAppCommands,
  registerAppCommand,
  runAppCommand,
  setAppCommandNavigator,
} from 'onyxia/app-commands'

const contract = (id: string) => ({
  id,
  title: id,
  description: 'Exercise the action registry.',
  effects: { summary: 'Updates the local test fixture.' },
})

test('actions validate input, apply defaults, and restore older handlers', async () => {
  const action = defineAppCommand({
    ...contract('test.handler'),
    input: { fields: { count: { type: 'integer', minimum: 0, default: 2 } } },
    result: { fields: { count: { type: 'integer' } } },
  })

  const first = attachAppCommandHandler(action, ({ count }) => ({ count }))
  const last = attachAppCommandHandler(action, ({ count }) => ({
    count: Number(count) + 1,
  }))

  try {
    expect((await runAppCommand(action)).result).toEqual({ count: 3 })
    expect((await runAppCommand(action, { count: -1 })).error?.code).toBe('invalid_selection')

    expect((await runAppCommand(action, { extra: true })).error?.code).toBe('invalid_selection')

    last()
    expect((await runAppCommand(action)).result).toEqual({ count: 2 })
    first()
    expect(listAppCommands().find(({ id }) => id === action.id)?.availability.ready).toBe(false)
  } finally {
    last()
    first()
    action.dispose()
  }
})

test('effects broadcast in order, even if an earlier handler fails', async () => {
  const effect = defineEffect(contract('test.broadcast'))
  const calls: string[] = []
  const first = attachEffectHandler(
    effect,
    () => {
      calls.push('first')
      throw new Error('Example failure')
    },
    { label: 'First screen' },
  )

  const second = attachEffectHandler(effect, () => {
    calls.push('second')
  })

  try {
    const outcome = await runAppCommand(effect)

    expect(calls).toEqual(['first', 'second'])
    expect(outcome.handlers?.map(({ status }) => status)).toEqual(['failed', 'succeeded'])

    expect(outcome.error?.failures?.[0]).toMatchObject({
      label: 'First screen',
      message: 'Example failure',
    })

    first()
    expect((await runAppCommand(effect)).result).toEqual({ handlerCount: 1 })
    second()
    expect((await runAppCommand(effect)).result).toEqual({ handlerCount: 0 })
  } finally {
    first()
    second()
    effect.dispose()
  }
})

test('a timeout reports promptly while holding the serial slot until the handler settles', async () => {
  const gate = Promise.withResolvers<void>()
  const entered = Promise.withResolvers<AbortSignal>()
  const first = registerAppCommand({
    ...contract('test.deadline'),
    execution: { timeoutMs: 30 },
    async run(_input, { signal, reportPartialEffect }) {
      reportPartialEffect('started')
      entered.resolve(signal)
      await gate.promise
    },
  })

  let secondRan = false
  const second = registerAppCommand({
    ...contract('test.queued'),
    run() {
      secondRan = true
    },
  })

  try {
    const pending = runAppCommand('test.deadline')
    const signal = await entered.promise
    const queued = runAppCommand('test.queued')

    expect(await pending).toMatchObject({
      status: 'failed',
      error: { code: 'timeout' },
      partialEffects: ['started'],
    })

    expect(signal.aborted).toBe(true)
    expect(secondRan).toBe(false)
    gate.resolve()
    expect((await queued).status).toBe('succeeded')
    expect(secondRan).toBe(true)
  } finally {
    gate.resolve()
    first.dispose()
    second.dispose()
  }
})

test('route-owned actions navigate and validate the awaited handler result', async () => {
  const action = defineAppCommand({
    ...contract('test.route'),
    route: '/checkout',
    result: { fields: { count: { type: 'integer' } } },
  })

  const visited: string[] = []
  let detach: (() => void) | undefined
  const removeNavigator = setAppCommandNavigator({
    async navigate(url) {
      visited.push(url)
      detach = attachAppCommandHandler(action, async () => ({
        count: 'invalid',
      }))

      return { ok: true, route: url }
    },
    location: () => undefined,
    subscribe: () => () => {},
  })

  try {
    const info = () => listAppCommands().find(({ id }) => id === action.id)!

    expect(info().availability).toMatchObject({ ready: true, route: { url: '/checkout' } })

    const outcome = await runAppCommand(action)

    expect(info().availability.ready).toBe(true)
    expect(info().availability).not.toHaveProperty('route')
    expect(info().effects?.navigation).toBe(true)
    expect(visited).toEqual(['/checkout'])
    expect(outcome).toMatchObject({
      status: 'failed',
      error: { code: 'execution_failure' },
      partialEffects: ['navigated to /checkout'],
    })

    expect(
      (await runAppCommand(action, {}, { registryRevision: appCommandsRevision() - 1 })).error
        ?.code,
    ).toBe('stale_identity')
  } finally {
    detach?.()
    removeNavigator()
    action.dispose()
  }
})

test('dispatch readiness follows navigation, platform and mounted handler readiness', async () => {
  let resolved = 0
  let ready = false
  const action = defineAppCommand({
    ...contract('test.dynamic'),
    route: () => {
      resolved++
      return '/orders'
    },
    availability: { ready: () => ({ ready, reason: 'Loading orders' }) },
  })

  const unsupported = defineAppCommand({
    ...contract('test.unsupported'),
    route: '/other',
    availability: { platforms: [] },
  })

  const live = (id = action.id) => listAppCommands().find((item) => item.id === id)!.availability
  let detach = () => {}
  const remove = setAppCommandNavigator({
    async navigate(url) {
      detach = attachAppCommandHandler(action, () => {})
      ready = true
      return { ok: true, route: url }
    },
    location: () => undefined,
    subscribe: () => () => {},
  })

  const restore = setAppCommandNavigator(undefined)

  try {
    expect(live()).toMatchObject({ ready: false, reason: 'no navigator installed' })
    expect(live()).not.toHaveProperty('route')
    expect((await runAppCommand(action)).error?.code).toBe('unavailable')
    restore()
    expect(live(unsupported.id).ready).toBe(false)
    expect(live(unsupported.id)).not.toHaveProperty('route')
    expect((await runAppCommand(unsupported)).error?.code).toBe('unavailable')
    expect(live()).toMatchObject({ ready: true, route: { fromInput: true } })
    expect(resolved).toBe(0)
    expect((await runAppCommand(action)).status).toBe('succeeded')
    expect(live().ready).toBe(true)
    expect(live()).not.toHaveProperty('route')
    ready = false
    expect(live()).toMatchObject({ ready: false, reason: 'Loading orders' })
    expect(live()).not.toHaveProperty('route')
    expect((await runAppCommand(action)).error?.code).toBe('unavailable')
    expect(resolved).toBe(1)
    detach()
    expect(live()).toMatchObject({ ready: true, route: { fromInput: true } })
  } finally {
    detach()
    restore()
    remove()
    unsupported.dispose()
    action.dispose()
  }
})
