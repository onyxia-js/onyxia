import { expect, open, test } from 'one/test'
import { waitFor } from './wait'

test(
  'the app opens the DevTools panel',
  async () => {
    const app = await open('/')

    await expect(app.getByRole('tab', { name: 'Tweaks' })).toExist()
    await expect(app.getByRole('heading', { name: 'Framework' })).toExist()
  },
  { targets: ['headless', 'web'] },
)

test(
  'the macOS DevTools window opens with its pin control',
  async () => {
    const app = await open('/')

    await expect(app.getByRole('window', { name: 'DevTools' })).toExist()

    const pin = app.getByRole('button', { name: 'Keep on top' })

    await expect(app.getByTestId('window-unpinned')).toExist()
    await pin.tap()
    await expect(app.getByTestId('window-pinned')).toExist()
  },
  { targets: ['macos'] },
)

test(
  'the waiting viewer offers the sandbox command before a relay appears',
  async () => {
    const app = await open({ path: '/', appearance: 'dark' })

    await waitFor(app.getByText('Connect an app'), 'connection heading')
    await waitFor(app.getByText('bun run sandbox'), 'sandbox command')
    await expect(app.getByRole('button', { name: 'Copy sandbox command' })).toExist()
  },
  { targets: ['macos', 'linux'] },
)

test(
  'the Linux DevTools window waits for a session',
  async () => {
    const app = await open('/')

    await waitFor(app.getByText('bun run sandbox'), 'sandbox command')

    await expect(app.getByRole('button', { name: 'Keep on top' })).toHaveCount(0)
  },
  { targets: ['linux'] },
)

async function withRelay(
  run: (
    connect: (
      label: string,
      grant?: string,
    ) => Promise<{
      socket: WebSocket
      resumeGrant: string
      invocation: Promise<unknown>
    }>,
  ) => Promise<void>,
) {
  const { mkdir, unlink, writeFile } = await import('node:fs/promises')
  const { homedir } = await import('node:os')
  const { join } = await import('node:path')
  const { startDevtoolsRelay } = await import('@onyxia-js/devtools/relay')
  const { encodeFrame, protocolVersion } = await import('@onyxia-js/devtools/protocol')
  const origin = 'http://127.0.0.1:54321'
  const relay = startDevtoolsRelay(origin)
  const id = crypto.randomUUID()
  const directory =
    process.platform === 'linux'
      ? (await import('../src/ui/discovery.linux.ts')).linuxDiscoveryDirectory()
      : join(homedir(), 'Library', 'Caches', 'onyxia-devtools', `v${protocolVersion}`)

  const path = join(directory, `${id}.json`)
  const sockets = new Set<WebSocket>()

  try {
    await mkdir(directory, { recursive: true, mode: 0o700 })
    await writeFile(
      path,
      JSON.stringify({
        v: protocolVersion,
        instanceId: id,
        project: 'Relay Test',
        endpoint: relay.endpoint,
        panelGrant: relay.panelGrant,
      }),
      { mode: 0o600, flag: 'wx' },
    )

    const BunWebSocket = WebSocket as unknown as new (
      url: string,
      options: { headers: Record<string, string> },
    ) => WebSocket

    async function connect(label: string, grant = relay.createTicket()) {
      const socket = new BunWebSocket(`${relay.endpoint}/app`, { headers: { Origin: origin } })

      sockets.add(socket)

      const invocation = Promise.withResolvers<unknown>()
      const connected = Promise.withResolvers<string>()
      const timer = setTimeout(
        () => connected.reject(new Error('Relay did not accept the test app')),
        5000,
      )

      socket.onopen = () => socket.send(encodeFrame('hello', { grant, label }))
      socket.onmessage = ({ data }) => {
        const frame = JSON.parse(String(data))

        if (frame.type === 'ready') {
          socket.send(
            encodeFrame('snapshot', {
              snapshot: {
                actions: [
                  {
                    id: 'test.export',
                    title: 'Export',
                    availability: { ready: true },
                    input: {
                      fields: {
                        Folder: { type: 'string', description: 'Output folder' },
                        Copies: { type: 'integer', minimum: 1, default: 1 },
                        Compress: { type: 'boolean', default: false },
                        Format: {
                          type: 'string',
                          enum: [
                            'Plain text',
                            'Markdown with embedded images and document metadata',
                            'HTML',
                          ],
                        },
                        Labels: { type: 'array', items: { type: 'string' } },
                        Metadata: { type: 'object' },
                      },
                    },
                  },
                  { id: 'test.action', title: `Test ${label}`, availability: { ready: true } },
                ],
                tweaks: [
                  {
                    id: 'title',
                    name: 'Title',
                    value: 'Typography',
                    override: null,
                    input: { type: 'string' },
                  },
                  {
                    id: 'scale',
                    name: 'Scale',
                    value: 1.25,
                    override: null,
                    input: { type: 'number', min: 0, max: 2, step: 0.1 },
                  },
                  {
                    id: 'size',
                    name: 'Size',
                    value: 'Medium',
                    override: null,
                    input: { type: 'select', options: ['Small', 'Medium', 'Large'] },
                  },
                  {
                    id: 'offset',
                    name: 'Offset',
                    value: { x: 0, y: 0 },
                    override: null,
                    input: {
                      type: 'xy',
                      xAxis: { min: -10, max: 10, step: 1 },
                      yAxis: { min: -10, max: 10, step: 1 },
                    },
                  },
                  {
                    id: 'accent',
                    name: 'Accent',
                    input: { type: 'color' },
                    value: '#2563eb',
                    override: null,
                  },
                ],
              },
            }),
          )

          connected.resolve(frame.resumeGrant)
        } else if (frame.type === 'invoke') {
          invocation.resolve(frame.command)
          socket.send(encodeFrame('outcome', { requestId: frame.requestId, outcome: { ok: true } }))
        }
      }

      socket.onerror = () => connected.reject(new Error('Could not connect test app'))

      const resumeGrant = await connected.promise.finally(() => clearTimeout(timer))

      return { socket, resumeGrant, invocation: invocation.promise }
    }

    await run(connect)
  } finally {
    for (const socket of sockets) {
      socket.close()
    }

    await unlink(path).catch(() => {})
    await relay.stop()
  }
}

test(
  'the desktop viewer discovers a session, dispatches an action and resumes after reload',
  async () => {
    await withRelay(async (connect) => {
      const app = await open('/')

      await waitFor(app.getByText('Open or reload the paired app to connect.'), 'relay ready')
      await expect(app.getByRole('button', { name: 'Copy sandbox command' })).toHaveCount(0)

      const web = await connect('Web')
      const tab = (name: string) =>
        app.getByRole(process.platform === 'linux' ? 'tab' : 'radio', { name })

      await waitFor(tab('Tweaks'), 'auto-selected session')
      await tab('Actions').tap()
      await app.getByRole('button', { name: 'Run Test Web' }).tap()
      await waitFor(
        app.getByRole('button', { name: 'Run Test Web, Succeeded' }),
        'successful action',
      )

      expect(await web.invocation).toEqual({ type: 'action.run', id: 'test.action', input: {} })
      web.socket.close()
      await waitFor(app.getByText('App disconnected'), 'disconnect')
      await connect('Reloaded', web.resumeGrant)
      await waitFor(tab('Tweaks'), 'resumed session')
      await tab('Actions').tap()
      await expect(app.getByRole('button', { name: 'Run Test Reloaded' })).toExist()
    })
  },
  { targets: ['macos', 'linux'] },
)

test(
  'desktop viewer chooses among sessions and routes logs to the selected app',
  async () => {
    await withRelay(async (connect) => {
      const first = await connect('Web')
      const second = await connect('iOS')
      const app = await open({ path: '/', appearance: 'light' })

      await waitFor(app.getByText('Choose an app session'), 'session choices')
      await app.getByText('Web').tap()

      const tab = (name: string) => app.getByRole('radio', { name })

      await waitFor(tab('Logs'), 'selected app')

      const { encodeFrame } = await import('@onyxia-js/devtools/protocol')
      const log = (socket: WebSocket, line: string) =>
        socket.send(encodeFrame('log', { entry: { level: 'info', at: '10:11:12', line } }))

      log(first.socket, 'Web record')
      log(second.socket, 'iOS record')
      await tab('Logs').tap()
      await waitFor(app.getByText('Web record'), 'web log')
      await expect(app.getByText('iOS record')).toHaveCount(0)
      log(first.socket, 'Second message')
      await waitFor(app.getByText('Second message'), 'second web log')
      await app.getByRole('textbox', { name: 'Find in logs' }).fill('Web record')
      await expect(app.getByText('Second message')).toHaveCount(0)
      await app.getByRole('button', { name: 'Show in context' }).tap()
      await waitFor(app.getByText('Second message'), 'surrounding logs')
      await expect(app.getByRole('button', { name: 'Copy 1 row' })).toExist()
      await tab('Sessions').tap()
      await app.getByText('iOS').tap()
      await tab('Logs').tap()
      await waitFor(app.getByText('iOS record'), 'iOS log')
      await expect(app.getByText('Web record')).toHaveCount(0)
      await app.getByText('App session').tap()
      await app.clock.settle()
      await app.getByRole('menuitem', { name: 'Relay Test · Web' }).tap()
      await app.clock.settle()
      expect((await app.getByTestId('active-session-name').text()).replace(/\s+/g, ' ')).toBe(
        'Relay Test · Web',
      )

      await tab('Logs').tap()
      await waitFor(app.getByText('Web record'), 'log restored after menu switch')
    })
  },
  { targets: ['macos'] },
)

test(
  'Gallery explains desktop access in the browser',
  async () => {
    const app = await open('/gallery')

    await expect(app.getByRole('heading', { name: 'Gallery' })).toExist()
    await app.getByRole('link', { name: 'Back to the DevTools preview' }).tap()
    await expect(app.getByRole('tab', { name: 'Tweaks' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'the macOS inspector filters tweaks and applies an exact numeric edit',
  async () => {
    await withRelay(async (connect) => {
      const web = await connect('Web')
      const app = await open('/')
      const field = (name: string) => app.getByRole('textbox', { name })

      await waitFor(field('Title'), 'title tweak')
      await app.clock.settle()
      await field('Filter tweaks').fill('scale')
      await app.clock.settle()
      await waitFor(field('Scale'), 'filtered scale tweak')
      await expect(field('Title')).toHaveCount(0)
      await field('Scale').fill('1.5')
      await app.getByRole('button', { name: 'Apply Scale' }).tap()
      await waitFor(app.getByText('Scale set to 1.5'), 'scale change')
      expect(await web.invocation).toEqual({ type: 'tweak.set', id: 'scale', value: 1.5 })
      await field('Scale').fill('1.9')
      await app.getByRole('button', { name: 'Increase Scale' }).tap()
      await waitFor(app.getByText('Scale set to 2'), 'step from the visible draft')
      await app.getByRole('button', { name: 'Clear filter' }).tap()
      await waitFor(field('Title'), 'all tweaks after clearing the filter')
    })
  },
  { targets: ['macos'] },
)

test(
  'the macOS color picker labels both channels and commits a transparent color',
  async () => {
    await withRelay(async (connect) => {
      const web = await connect('Web')
      const app = await open({ path: '/', appearance: 'dark' })
      const edit = app.getByRole('button', { name: 'Edit Accent, #2563eb' })

      await waitFor(edit, 'accent tweak')
      await app.clock.settle()
      await edit.tap()
      await app.clock.settle()
      await waitFor(app.getByText('Hue'), 'hue channel')
      await waitFor(app.getByText('Opacity'), 'alpha channel')
      await app.getByRole('textbox', { name: 'Color value' }).fill('#22334480')
      await app.getByRole('button', { name: 'Done' }).tap()
      await expect(app.getByRole('textbox', { name: 'Color value' })).toHaveCount(0)
      await waitFor(app.getByText('Updated Accent'), 'color change')
      expect(await web.invocation).toEqual({ type: 'tweak.set', id: 'accent', value: '#22334480' })
    })
  },
  { targets: ['macos'] },
)

test(
  'the macOS inspector chooses a typed value from a custom menu',
  async () => {
    await withRelay(async (connect) => {
      const web = await connect('Web')
      const app = await open({ path: '/', appearance: 'dark' })
      const size = app.getByRole('combobox', { name: 'Size' })
      const large = app.getByTestId('choice-Size-Large')

      await waitFor(size, 'size choice')
      await app.clock.settle()
      await size.tap()
      await waitFor(large, 'opened size menu')
      await expect(large).toExist()
      await app.getByRole('textbox', { name: 'Filter tweaks' }).tap()
      await app.clock.settle()
      await expect(large).toHaveCount(0)
      await size.tap()
      await waitFor(large, 'reopened size menu')
      await large.tap()
      await waitFor(app.getByText('Updated Size'), 'choice update')
      expect(await web.invocation).toEqual({ type: 'tweak.set', id: 'size', value: 'Large' })
      await expect(large).toHaveCount(0)
    })
  },
  { targets: ['macos'] },
)

test(
  'the macOS action editor delivers field values, list items and choices through the relay',
  async () => {
    await withRelay(async (connect) => {
      const web = await connect('Web')
      const app = await open({ path: '/', appearance: 'dark' })
      const button = (name: string) => app.getByRole('button', { name })
      const field = (name: string) => app.getByRole('textbox', { name })
      const actions = app.getByRole('radio', { name: 'Actions' })

      await waitFor(actions, 'action tab')
      await app.clock.settle()
      await actions.tap()
      await app.clock.settle()
      await waitFor(button('Configure Export'), 'export command')
      await field('Filter actions').fill('test.export')
      await app.clock.settle()
      await expect(button('Run Test Web')).toHaveCount(0)
      await button('Configure Export').tap()
      await app.clock.settle()
      await button('Run Export').tap()
      await expect(app.getByText('Enter a value for Folder.')).toExist()
      await field('Folder').fill('Drafts')
      await field('Copies').fill('3')
      await button('Add Labels').tap()
      await field('Labels 1').fill('Review')
      await button('Back to actions').tap()
      await app.clock.settle()
      await expect(button('Run Test Web')).toHaveCount(0)
      await button('Clear filter').tap()
      await waitFor(button('Run Test Web'), 'restored action')
      await button('Configure Export, Draft').tap()
      await app.clock.settle()
      await app.getByRole('combobox', { name: 'Format' }).tap()
      await app.clock.settle()
      await app
        .getByTestId('choice-Format-Markdown with embedded images and document metadata')
        .tap()

      await field('Metadata property name').fill('version')
      await app.getByRole('combobox', { name: 'Metadata type' }).tap()
      await app.clock.settle()
      await app.getByTestId('choice-Metadata type-Number').tap()
      await button('Add Metadata').tap()
      await field('Metadata.version').fill('12')
      await app.clock.settle()
      await button('Run Export').tap()
      await waitFor(app.getByText('Succeeded'), 'export result')
      expect(await web.invocation).toEqual({
        type: 'action.run',
        id: 'test.export',
        input: {
          Folder: 'Drafts',
          Copies: 3,
          Compress: false,
          Format: 'Markdown with embedded images and document metadata',
          Labels: ['Review'],
          Metadata: { version: 12 },
        },
      })
    })
  },
  { targets: ['macos'] },
)
