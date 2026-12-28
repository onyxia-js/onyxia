import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { act, create } from 'react-test-renderer'
import {
  attachAppCommandHandler,
  defineAppCommand,
  listAppCommands,
  registerAppCommand,
  runAppCommand,
  setAppCommandNavigator,
} from 'onyxia/app-commands'

import { useAppCommandPalette, type PaletteCommand } from 'onyxia/app-commands/palette'

test('the palette follows opt-in registrations without restricting discovery or execution', async () => {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  let commands: PaletteCommand[] = []
  function Probe() {
    commands = useAppCommandPalette()
    return null
  }

  let root: ReturnType<typeof create>
  let count = 0
  const hidden = registerAppCommand({
    id: 'palette.hidden',
    title: 'Hidden',
    run() {
      count++
    },
  })

  const required = defineAppCommand({
    id: 'palette.input',
    title: 'Input',
    palette: true,
    input: { fields: { n: { type: 'integer' } } },
  })

  const visible = defineAppCommand({
    id: 'palette.visible',
    title: 'Visible',
    route: '/visible',
    palette: true,
    input: { fields: { n: { type: 'integer', default: 5 } } },
  })

  let detach = () => {}
  let removeNavigator = () => {}

  try {
    await act(async () => {
      root = create(createElement(Probe))
    })

    expect(commands.map((command) => command.value)).toEqual([visible.id])
    expect(commands[0]).toMatchObject({ label: 'Visible', disabled: true })
    expect(listAppCommands().some((command) => command.id === 'palette.hidden')).toBe(true)
    await act(async () => {
      removeNavigator = setAppCommandNavigator({
        navigate: async (url) => ({ ok: true, route: url }),
        location: () => undefined,
        subscribe: () => () => {},
      })
    })

    expect(commands[0].disabled).toBe(false)
    await act(async () => removeNavigator())
    expect(commands[0].disabled).toBe(true)
    await runAppCommand('palette.hidden')
    expect(count).toBe(1)
    await act(async () => {
      detach = attachAppCommandHandler(visible, ({ n }) => {
        count = Number(n)
      })
    })

    expect(commands[0].disabled).toBe(false)
    await commands[0].run()
    expect(count).toBe(5)
    await act(async () => {
      detach()
    })

    expect(commands[0].disabled).toBe(true)
    await act(async () => {
      visible.dispose()
    })

    expect(commands).toEqual([])
  } finally {
    await act(async () => root?.unmount())
    removeNavigator()
    detach()
    visible.dispose()
    required.dispose()
    hidden.dispose()
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
