import { expect, test } from 'bun:test'
import { boundary, createScenarioRuntime, defineScenario } from 'onyxia/scenarios'
import { playGalleryEntry } from 'onyxia/gallery'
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

test('scenario data is available during environment setup and cleared after a failed navigation', async () => {
  const read = boundary(async () => 'live')
  const scenario = defineScenario({
    id: 'demo',
    setup({ mock }) {
      mock(read, 'sample')
    },
  })

  const scenarios = createScenarioRuntime({ scenarios: [scenario] })
  const events: string[] = []
  const browser = {
    newContext: () => ({
      routeWebSocket() {},
      route() {},
      newPage: () => ({ setDefaultTimeout() {}, on() {}, goto: () => ({ ok: () => false }) }),
      async close() {
        events.push(await read())
      },
    }),
  }

  await expect(
    replay(
      browser,
      { open: '/', kind: 'shot', title: 'Test', scenario: 'demo' },
      {
        origin: 'http://127.0.0.1:4567',
        scenarios,
        async environment() {
          events.push(await read())
        },
      },
      playGalleryEntry,
    ),
  ).rejects.toThrow('Unable to open')

  expect(events).toEqual(['sample', 'sample'])
  expect(await read()).toBe('live')
})
