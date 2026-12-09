import { expect, test } from 'bun:test'
import { startDevtoolsRelay } from '../scripts/devtools-relay.ts'
import { encodeFrame, parseFrame } from '../src/devtools/protocol.ts'

const origin = 'http://127.0.0.1:54321'

function connect(url: string, appOrigin?: string) {
  const socket = appOrigin
    ? new WebSocket(url, { headers: { Origin: appOrigin } })
    : new WebSocket(url)

  const closed = new Promise<CloseEvent>((resolve) => {
    socket.onclose = resolve
  })

  const frames: NonNullable<ReturnType<typeof parseFrame>>[] = []

  socket.onmessage = ({ data }) => {
    const frame = parseFrame(data)

    if (frame) {
      frames.push(frame)
    }
  }

  return {
    socket,
    closed,
    opened: new Promise<void>((resolve) => {
      socket.onopen = () => resolve()
    }),
    send(type: string, fields: object) {
      socket.send(encodeFrame(type, fields))
    },
    async next(type: string) {
      for (let attempt = 0; attempt < 100; attempt++) {
        const index = frames.findIndex((frame) => frame.type === type)

        if (index >= 0) {
          return frames.splice(0, index + 1).at(-1)
        }

        await Bun.sleep(10)
      }

      throw new Error(`Missing ${type} frame`)
    },
    frames,
  }
}

test('the relay separates the browser origin, panel grant, and single-use app grant', async () => {
  const relay = startDevtoolsRelay(origin)

  try {
    const wrongOrigin = connect(
      `${relay.endpoint}/app`,
      'http://127.0.0.1:54322',
    )

    expect((await wrongOrigin.closed).code).toBe(1006)

    const browserPanel = connect(`${relay.endpoint}/panel`, origin)

    expect((await browserPanel.closed).code).toBe(1006)

    const ticket = relay.createTicket()
    const wrongRole = connect(`${relay.endpoint}/panel`)

    await wrongRole.opened
    wrongRole.send('hello', { grant: ticket })
    expect((await wrongRole.closed).code).toBe(1008)

    const app = connect(`${relay.endpoint}/app`, origin)

    await app.opened
    app.send('hello', { grant: ticket, label: 'Web' })
    expect((await app.next('ready'))?.resumeGrant).toHaveLength(64)

    const replay = connect(`${relay.endpoint}/app`, origin)

    await replay.opened
    replay.send('hello', { grant: ticket, label: 'Replay' })
    expect((await replay.closed).code).toBe(1008)
  } finally {
    await relay.stop()
  }
})

test('a resumed app gets fresh state and no pending command is replayed', async () => {
  const relay = startDevtoolsRelay(origin)

  try {
    const panel = connect(`${relay.endpoint}/panel`)

    await panel.opened
    panel.send('hello', { grant: relay.panelGrant })
    await panel.next('ready')

    const app = connect(`${relay.endpoint}/app`, origin)

    await app.opened
    app.send('hello', { grant: relay.createTicket(), label: 'Web' })

    const resumeGrant = (await app.next('ready'))?.resumeGrant
    const snapshot = { actions: [], tweaks: [] }
    const styles = [
      {
        location: 'app.tsx:4:21',
        source: 'css({ padding: "4" })',
        className: 'p_4',
      },
    ]

    app.send('snapshot', { snapshot: { ...snapshot, styles } })

    const session = (await panel.next('session'))?.session as { id: string }

    expect(session).toMatchObject({ snapshot: { styles } })

    const command = { type: 'action.run', id: 'demo.increment', input: {} }

    panel.send('request', {
      requestId: 'first',
      sessionId: session.id,
      command,
    })

    const interrupted = await app.next('invoke')

    app.socket.close()
    await panel.next('disconnected')
    expect(await panel.next('outcome')).toMatchObject({
      requestId: 'first',
      outcome: { ok: false },
    })

    const reloaded = connect(`${relay.endpoint}/app`, origin)

    await reloaded.opened
    reloaded.send('hello', { grant: resumeGrant, label: 'Web' })
    await reloaded.next('ready')
    reloaded.send('snapshot', { snapshot })
    expect((await panel.next('session'))?.session).toMatchObject({
      id: session.id,
    })

    panel.send('request', {
      requestId: 'second',
      sessionId: session.id,
      command,
    })

    const invocation = await reloaded.next('invoke')

    expect(invocation?.requestId).not.toBe(interrupted?.requestId)
    reloaded.send('outcome', {
      requestId: interrupted?.requestId,
      outcome: { ok: true },
    })

    reloaded.send('outcome', {
      requestId: invocation?.requestId,
      outcome: { ok: true, result: { count: 1 } },
    })

    expect(await panel.next('outcome')).toMatchObject({
      requestId: 'second',
      outcome: { ok: true, result: { count: 1 } },
    })

    expect(reloaded.frames).toEqual([])
  } finally {
    await relay.stop()
  }
})
