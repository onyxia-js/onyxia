import { expect, test } from 'bun:test'
import { runAction } from 'onyxia/actions'
import { registerCoreframeDevStatus } from 'onyxia/devtools/coreframe'
import { registerQueryHealth } from 'onyxia/devtools/queries'
import { createDrizzleQueryProbe } from 'onyxia/devtools/queries/drizzle'

// Bun's test runner otherwise sets NODE_ENV to test.
async function inDevelopment(run: () => Promise<void>) {
  const previous = process.env.NODE_ENV

  process.env.NODE_ENV = 'development'
  try {
    await run()
  } finally {
    process.env.NODE_ENV = previous
  }
}

test('Coreframe status uses the local control socket and forwards only a status summary', async () => {
  let socketPath = '/.coreframe/managed-dev/socket'
  let upgrades = 0
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request, server) {
      const url = new URL(request.url)

      if (url.pathname === '/.coreframe/managed-dev/bootstrap') {
        return Response.json({
          protocol: 1,
          socket: socketPath,
          token: 'test-token',
        })
      }

      if (
        url.pathname === '/.coreframe/managed-dev/socket' &&
        url.searchParams.get('token') === 'test-token' &&
        request.headers.get('sec-websocket-protocol') === 'coreframe-control' &&
        server.upgrade(request, {
          headers: { 'Sec-WebSocket-Protocol': 'coreframe-control' },
        })
      ) {
        upgrades++
        return
      }

      return new Response(null, { status: 404 })
    },
    websocket: {
      open(socket) {
        socket.send(
          JSON.stringify({
            type: 'custom',
            event: 'coreframe:managed-dev:status',
            data: {
              status: {
                mode: 'managed',
                currentCommit: '123456789abcde',
                setupFailure: {
                  stage: 'migration',
                  output: 'private setup output',
                },
                checks: {
                  commands: [{ status: 'failed' }, { status: 'passed' }],
                },
              },
            },
          }),
        )
      },
      message() {},
    },
  })

  try {
    await inDevelopment(async () => {
      const dispose = registerCoreframeDevStatus(server.url.origin)

      try {
        const outcome = await runAction('coreframe.managed-dev.status')

        expect(outcome.result).toEqual({
          mode: 'managed',
          commit: '123456789abc',
          phase: 'migration',
          failedChecks: 1,
        })

        socketPath = '//example.invalid/socket'

        const unavailable = await runAction('coreframe.managed-dev.status')

        expect(unavailable.status).toBe('failed')
        expect(upgrades).toBe(1)
      } finally {
        dispose()
      }
    })
  } finally {
    await server.stop(true)
  }
})

test('Queries returns timing for successes and failures without forwarding rows or driver errors', async () => {
  await inDevelopment(async () => {
    const probe = createDrizzleQueryProbe(
      {
        all: () => [{ internal: 'query row' }],
      },
      'read only',
    )

    const brokenProbe = createDrizzleQueryProbe(
      {
        async execute() {
          throw new Error('private connection details')
        },
      },
      'read only',
    )

    let runProbe = probe
    const dispose = registerQueryHealth(() => runProbe())

    try {
      const healthy = await runAction('database.query-health')

      expect(healthy.result).toEqual({
        ok: true,
        durationMs: expect.any(Number),
      })

      runProbe = brokenProbe

      const unhealthy = await runAction('database.query-health')

      expect(unhealthy.result).toEqual({
        ok: false,
        durationMs: expect.any(Number),
      })
    } finally {
      dispose()
    }
  })
})

test('Coreframe Vite status removes the hot subscription after reading the status', async () => {
  await inDevelopment(async () => {
    let listener: ((data: unknown) => void) | undefined
    const dispose = registerCoreframeDevStatus({
      on(event, callback) {
        expect(event).toBe('coreframe:managed-dev:status')
        listener = callback
      },
      off(_event, callback) {
        if (listener === callback) {
          listener = undefined
        }
      },
      send(event) {
        expect(event).toBe('coreframe:managed-dev:status-request')
        listener?.({ status: { mode: 'waiting' } })
      },
    })

    try {
      const outcome = await runAction('coreframe.managed-dev.status')

      expect(outcome.result?.mode).toBe('waiting')
      expect(listener).toBeUndefined()
    } finally {
      dispose()
    }
  })
})
