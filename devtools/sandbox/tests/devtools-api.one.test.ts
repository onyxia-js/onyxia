import { expect, open, test } from 'one/test'
import type { Command, Outcome, Session } from '@onyxia-js/devtools/protocol'

// The shipped web build strips live edits. test:paired provides a development server.
const origin = process.env.ONYXIA_TEST_ORIGIN

test('actions use the current step and unregister on unmount', async () => {
  const app = await open('/devtools-api')
  const count = app.getByTestId('api-count')
  const run = app.getByRole('button', { name: 'Run increment' })

  const status = app.getByTestId('api-status')
  const step = app.getByTestId('step-size')

  if (origin) {
    await expect(app.getByTestId('pairing-status')).toHaveText(
      'Local only. Use bun run sandbox in devtools/ to open a paired tab.',
    )
  }

  await expect(step).toHaveText('1')
  await expect(status).toHaveText('Not run')
  await run.tap()
  await app.clock.settle()
  await expect(count).toHaveText('Count 1')
  await expect(status).toHaveText('succeeded')
  if (await app.getByTestId('live-tweaks-unavailable').count()) {
    await expect(app.getByRole('button', { name: 'Set step to 2' })).toHaveCount(0)
    await run.tap()
    await app.clock.settle()
    await expect(count).toHaveText('Count 2')
  } else {
    const emphasis = app.getByRole('button', { name: 'Emphasize count' })

    await emphasis.tap()
    await expect(emphasis).toHaveText('On')
    await app.getByRole('button', { name: 'Set step to 2' }).tap()
    await expect(step).toHaveText('2')
    await run.tap()
    await app.clock.settle()
    await expect(count).toHaveText('Count 3')
    await app.getByRole('button', { name: 'Revert step' }).tap()
    await expect(step).toHaveText('1')
    await expect(emphasis).toHaveText('On')
    await emphasis.tap()
    await expect(emphasis).toHaveText('Off')
    await run.tap()
    await app.clock.settle()
    await expect(count).toHaveText('Count 4')
  }

  await app.getByRole('button', { name: 'Unmount counter' }).tap()
  await run.tap()
  await app.clock.settle()
  await expect(status).toHaveText('failed')
  await expect(app.getByText('Counter unmounted')).toExist()
  await expect(step).toHaveCount(0)
  await app.getByRole('button', { name: 'Mount counter' }).tap()
  await app.clock.settle()
  await expect(status).toHaveText('Not run')
  await expect(count).toHaveText('Count 0')
  await run.tap()
  await app.clock.settle()
  await expect(count).toHaveText('Count 1')
  await expect(status).toHaveText('succeeded')
})

if (origin) {
  test(
    'rejected pairing explains recovery and leaves the counter usable',
    async () => {
      const { startDevtoolsRelay } = await import('@onyxia-js/devtools/relay')
      const relay = startDevtoolsRelay(origin)

      try {
        const fragment = new URLSearchParams({
          onyxiaEndpoint: relay.endpoint,
          onyxiaTicket: '0'.repeat(64),
        })

        const app = await open({ path: '/devtools-api#' + fragment })

        await app.clock.settle()
        await expect(app.getByTestId('pairing-status')).toHaveText(
          'Pairing unavailable. Use bun run sandbox in devtools/ to open a new tab.',
        )

        await app.getByRole('button', { name: 'Run increment' }).tap()
        await expect(app.getByTestId('api-count')).toHaveText('Count 1')
      } finally {
        await relay.stop()
      }
    },
    { targets: ['web'] },
  )

  test(
    'paired sandbox exchanges live steps, actions and inspected props with the relay',
    async () => {
      const { startDevtoolsRelay } = await import('@onyxia-js/devtools/relay')
      const { encodeFrame, isOutcome, isSession, parseFrame } =
        await import('@onyxia-js/devtools/protocol')

      const relay = startDevtoolsRelay(origin)
      const panel = new WebSocket(relay.endpoint + '/panel')
      let session: Session | undefined
      const outcomes = new Map<string, Outcome>()

      panel.onopen = () => panel.send(encodeFrame('hello', { grant: relay.panelGrant }))
      panel.onmessage = ({ data }) => {
        const frame = parseFrame(data)

        if (frame?.type === 'session' && isSession(frame.session)) {
          session = frame.session
        }

        if (
          frame?.type === 'outcome' &&
          typeof frame.requestId === 'string' &&
          isOutcome(frame.outcome)
        ) {
          outcomes.set(frame.requestId, frame.outcome)
        }
      }

      async function waitFor(label: string, ready: () => boolean) {
        for (let attempt = 0; attempt < 200; attempt++) {
          if (ready()) {
            return
          }

          await Bun.sleep(25)
        }

        throw Error('Missing ' + label)
      }

      async function request(command: Command) {
        const requestId = crypto.randomUUID()

        panel.send(encodeFrame('request', { requestId, sessionId: session?.id, command }))
        await waitFor(command.type, () => outcomes.has(requestId))
        expect(outcomes.get(requestId)?.ok).toBe(true)
      }

      let stopped = false

      try {
        const fragment = new URLSearchParams({
          onyxiaEndpoint: relay.endpoint,
          onyxiaTicket: relay.createTicket(),
        })

        const app = await open({
          path: '/devtools-api#' + fragment,
          width: 380,
          height: 628,
        }).catch(() => {
          // A navigation error may include the temporary pairing URL.
          throw Error('Could not open the paired sandbox.')
        })

        await waitFor(
          'paired counter',
          () => session?.snapshot.actions.some(({ id }) => id === 'demo.increment') ?? false,
        )

        const pairing = app.getByTestId('pairing-status')

        await expect(pairing).toHaveText(
          'Relay connected. Change Step in Tweaks or run Increment in Actions.',
        )

        await request({ type: 'tweak.set', id: 'demo.counter.step', value: 4 })
        await app.clock.settle()
        await expect(app.getByTestId('step-size')).toHaveText('4')
        await request({ type: 'action.run', id: 'demo.increment', input: {} })
        await app.clock.settle()

        const count = app.getByTestId('api-count')

        await expect(count).toHaveText('Count 4')
        await expect(app.getByTestId('api-status')).toHaveText('succeeded')
        await request({ type: 'inspect.start' })
        await count.tap()
        await waitFor(
          'counter inspection',
          () => session?.snapshot.inspection?.element?.name === 'Counter',
        )

        const picked = session?.snapshot.inspection?.element

        expect(picked?.props?.count).toBe(4)
        expect(picked?.tweakIds.includes('demo.counter.step')).toBe(true)
        await request({ type: 'inspect.start' })
        await waitFor('second pick', () => session?.snapshot.inspection?.picking === true)
        await request({ type: 'inspect.cancel' })
        await waitFor('cancel pick', () => session?.snapshot.inspection?.picking === false)
        expect(session?.snapshot.inspection?.element?.id).toBe(picked?.id)
        await request({ type: 'tweak.set', id: 'demo.counter.emphasis', value: true })
        await app.clock.settle()

        const emphasis = app.getByRole('button', { name: 'Emphasize count' })

        await expect(emphasis).toHaveText('On')
        await app.getByRole('button', { name: 'Revert step' }).tap()
        await waitFor(
          'step reset',
          () =>
            session?.snapshot.tweaks.find(({ id }) => id === 'demo.counter.step')?.override ===
            null,
        )

        await waitFor(
          'updated inspected props',
          () => session?.snapshot.inspection?.element?.props?.step === 1,
        )

        await expect(emphasis).toHaveText('On')
        await request({ type: 'tweak.revert', id: 'demo.counter.emphasis' })
        await app.clock.settle()
        await expect(emphasis).toHaveText('Off')
        await app.getByRole('button', { name: 'Unmount counter' }).tap()
        await waitFor(
          'unregistered controls',
          () => session?.snapshot.tweaks.length === 0 && session.snapshot.actions.length === 0,
        )

        await waitFor(
          'release unmounted selection',
          () => session?.snapshot.inspection?.element === undefined,
        )

        await app.getByRole('button', { name: 'Mount counter' }).tap()
        await request({ type: 'inspect.start' })
        await count.tap()
        await waitFor(
          'remounted counter',
          () => session?.snapshot.inspection?.element?.props?.count === 0,
        )

        expect(session?.snapshot.inspection?.element?.id === picked?.id).toBe(false)
        await request({ type: 'inspect.clear' })
        await waitFor('clear selection', () => session?.snapshot.inspection?.element === undefined)

        await relay.stop()
        stopped = true
        await app.clock.settle()
        await expect(pairing).toHaveText('Reconnecting to the relay… Local controls still work.')
      } finally {
        panel.close()
        if (!stopped) {
          await relay.stop()
        }
      }
    },
    { targets: ['web'] },
  )
}

test(
  'component previews edit and revert color, XY, curve and spring tweaks',
  async () => {
    const app = await open({ path: '/devtools-host', width: 960, height: 680 })
    const button = (name: string) => app.getByRole('button', { name })
    const field = (name: string) => app.getByRole('textbox', { name })
    const values = app.getByTestId('tweak-values')
    const baseline = '#2563eb 0 0 0.25 0.1 0.25 1 170 18'

    await button('Tweak example').tap()
    await button('Working').tap()
    await app.clock.settle()
    await expect(values).toHaveText(baseline)
    if (!origin) {
      await expect(app.getByTestId('preview-heading-tweaks')).toHaveCount(0)
      return
    }

    await expect(app.getByRole('group', { name: 'Offset' })).toExist()
    await button('Edit Accent, #2563eb').tap()
    await field('Color value').fill('#123456')
    await button('Close color picker').tap()
    await field('X').fill('4')
    await field('Y').tap()
    await expect(values).toHaveText('#123456 4 0 0.25 0.1 0.25 1 170 18')
    await app.getByRole('combobox', { name: 'Curve preset' }).tap()
    await app.getByRole('option', { name: 'Ease in out' }).tap()
    await button('Replay Curve').tap()
    await field('Damping').fill('27')
    await field('Stiffness').tap()
    await button('Replay Bounce').tap()
    await expect(values).toHaveText('#123456 4 0 0.42 0 0.58 1 170 27')

    for (const name of ['Bounce', 'Curve', 'Offset', 'Accent']) {
      await button('Revert ' + name).tap()
    }

    await expect(values).toHaveText(baseline)

    await field('X').fill('7')
    await field('Y').tap()

    const moved = app.getByText('#2563eb 7 0 0.25 0.1 0.25 1 170 18')

    await expect(moved).toExist()
    await button('Samples · Compare').tap()
    await button('Inspect Removed').tap()
    await app.clock.settle()
    await expect(moved).toExist()
    await expect(app.getByText(baseline)).toExist()
    await field('Damping').fill('22')
    await field('Stiffness').tap()
    await expect(app.getByText('#2563eb 0 0 0.25 0.1 0.25 1 170 22')).toExist()
    await button('Reset Removed').tap()
    await app.clock.settle()
    await expect(moved).toExist()
    await expect(app.getByText(baseline)).toExist()
    await button('Inspect Working').tap()
    await button('Revert Offset').tap()
    await expect(app.getByText(baseline)).toHaveCount(2)
  },
  { targets: ['web'] },
)
