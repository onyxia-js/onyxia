import { expect, test } from 'bun:test'
import { replay } from '../gallery/driver.web.js'

test('unconfigured writes fail the flow and release the isolated session', async () => {
  const events: string[] = []
  let intercept: (route: unknown) => Promise<void>
  const context = {
    routeWebSocket() {},
    route(_: string, handler: typeof intercept) {
      intercept = handler
    },
    newPage: () => ({ setDefaultTimeout() {}, on() {} }),
    close() {
      events.push('closed')
    },
  }

  const origin = 'http://127.0.0.1:4567'

  await expect(
    replay({ newContext: () => context }, {}, { origin }, async () => {
      await intercept({
        request: () => ({ url: () => origin + '/api/subscriptions', method: () => 'POST' }),
        async abort() {
          events.push('aborted')
        },
        async continue() {
          events.push('sent')
        },
      })
    }),
  ).rejects.toThrow('Missing fixture for POST /api/subscriptions')

  expect(events).toEqual(['aborted', 'closed'])
})
