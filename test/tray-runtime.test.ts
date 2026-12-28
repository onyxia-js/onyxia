import { describe, expect, mock, test } from 'bun:test'

import type {
  Backend,
  NativeMenuItem,
  NativeTrayEvent,
  NativeTrayOptions,
} from '../src/tray/backend'

import { createTrayRuntime } from '../src/tray/runtime'
import { TrayError } from '../src/tray/types'

function makeBackend() {
  let listener: ((event: NativeTrayEvent) => void) | undefined
  const created: NativeTrayOptions[] = []
  const updated: NativeTrayOptions[] = []
  const destroyed: string[] = []
  const residencyStarted: string[] = []
  const residencyEnded: string[] = []
  let visible = true

  const backend: Backend = {
    async availability() {
      return { available: true, platform: 'macos' }
    },
    async create(options) {
      created.push(options)
    },
    async update(_id, options) {
      updated.push(options)
    },
    async destroy(id) {
      destroyed.push(id)
    },
    async showWindows() {
      visible = true
      return true
    },
    async hideWindows() {
      visible = false
    },
    async toggleWindows() {
      visible = !visible
      return visible
    },
    async windowsVisible() {
      return visible
    },
    async beginResidency(token) {
      residencyStarted.push(token)
    },
    async endResidency(token) {
      residencyEnded.push(token)
    },
    subscribe(handler) {
      listener = handler
    },
  }

  return {
    backend,
    created,
    updated,
    destroyed,
    residencyStarted,
    residencyEnded,
    emit(event: NativeTrayEvent) {
      listener?.(event)
    },
  }
}

function findMenuItemOrUndefined(
  items: NativeMenuItem[] | null | undefined,
  key: string,
): NativeMenuItem | undefined {
  for (const item of items ?? []) {
    if (item.key === key) {
      return item
    }

    const nested = findMenuItemOrUndefined(item.items, key)

    if (nested) {
      return nested
    }
  }

  return undefined
}

function findMenuItem(items: NativeMenuItem[] | null | undefined, key: string): NativeMenuItem {
  const item = findMenuItemOrUndefined(items, key)

  if (item) {
    return item
  }

  throw new Error(`Menu item ${key} was not serialized.`)
}

describe('tray runtime', () => {
  test('routes activation and native menu events to app-owned callbacks', async () => {
    const fake = makeBackend()
    const runtime = createTrayRuntime(fake.backend)
    const activate = mock(() => {})
    const select = mock(() => {})
    const checkboxChange = mock((_value: boolean) => {})
    const radioChange = mock((_value: string) => {})

    const tray = await runtime.createTray({
      id: 'workspace',
      icon: { type: 'named', name: 'tray.full' },
      title: 'Workspace',
      tooltip: 'Workspace is running',
      onActivate: activate,
      menu: [
        { type: 'action', key: 'open', label: 'Open', onSelect: select },
        {
          type: 'checkbox',
          key: 'sync',
          label: 'Sync',
          value: false,
          onValueChange: checkboxChange,
        },
        {
          type: 'radio-group',
          key: 'theme',
          value: 'light',
          items: [
            { key: 'light', label: 'Light' },
            { key: 'dark', label: 'Dark', value: 'dark' },
          ],
          onValueChange: radioChange,
        },
        {
          type: 'submenu',
          key: 'more',
          label: 'More',
          items: [
            {
              type: 'action',
              key: 'nested',
              label: 'Nested',
              onSelect: select,
            },
          ],
        },
        {
          type: 'section',
          key: 'section',
          label: 'Workspace',
          items: [{ type: 'separator', key: 'nested-separator' }],
        },
      ],
    })

    const menu = fake.created[0]?.menu
    const action = findMenuItem(menu, 'open')
    const checkbox = findMenuItem(menu, 'sync')
    const radio = findMenuItem(menu, 'dark')
    const nestedAction = findMenuItem(menu, 'nested')

    fake.emit({ id: tray.id, type: 'activate' })
    fake.emit({ id: tray.id, type: 'action', token: action.token ?? '' })
    fake.emit({ id: tray.id, type: 'action', token: nestedAction.token ?? '' })
    fake.emit({
      id: tray.id,
      type: 'checkbox',
      token: checkbox.token ?? '',
      value: true,
    })

    fake.emit({
      id: tray.id,
      type: 'radio',
      token: radio.token ?? '',
      value: 'dark',
    })

    expect(activate).toHaveBeenCalledTimes(1)
    expect(select).toHaveBeenCalledTimes(2)
    expect(checkboxChange).toHaveBeenCalledWith(true)
    expect(radioChange).toHaveBeenCalledWith('dark')
    expect(findMenuItem(menu, 'sync').value).toBe(false)

    await tray.update({
      menu: [
        {
          type: 'checkbox',
          key: 'sync',
          label: 'Sync',
          value: true,
          onValueChange: checkboxChange,
        },
      ],
    })

    expect(fake.updated[0]?.menu?.[0]?.value).toBe(true)
    expect(findMenuItem(fake.updated[0]?.menu, 'sync').token).not.toBe(checkbox.token)

    await tray.update({
      icon: undefined,
      tooltip: undefined,
      title: undefined,
      menu: undefined,
      onActivate: undefined,
    })

    expect(fake.updated[1]?.title).toBe('Workspace')
    expect(fake.updated[1]?.tooltip).toBe('Workspace is running')
    expect(fake.updated[1]?.menu?.[0]?.value).toBe(true)
    expect(fake.updated[1]?.onActivate).toBe(true)

    await tray.update({
      tooltip: null,
      title: null,
      menu: null,
      onActivate: null,
    })

    expect(fake.updated[2]?.title).toBeUndefined()
    expect(fake.updated[2]?.tooltip).toBeUndefined()
    expect(fake.updated[2]?.menu).toBeNull()
    expect(fake.updated[2]?.onActivate).toBe(false)
  })

  test('serializes partial updates and dispose in call order', async () => {
    const fake = makeBackend()
    const runtime = createTrayRuntime(fake.backend)
    const gate = Promise.withResolvers<void>()
    let updateCount = 0

    fake.backend.update = async (_id, options) => {
      fake.updated.push(options)
      updateCount += 1
      if (updateCount === 1) {
        await gate.promise
      }
    }

    const tray = await runtime.createTray({
      id: 'workspace',
      icon: { type: 'named', name: 'tray.full' },
    })

    const first = tray.update({ tooltip: 'Updated' })

    await Promise.resolve()

    const second = tray.update({ title: 'Workspace' })
    const destroy = tray.destroy()
    const repeatedDestroy = tray.destroy()

    expect(repeatedDestroy).toBe(destroy)
    expect(tray.isDestroyed).toBe(false)
    await expect(tray.update({ tooltip: 'Too late' })).rejects.toMatchObject({
      code: 'destroyed',
    })

    gate.resolve()
    await Promise.all([first, second, destroy])

    expect(fake.updated).toHaveLength(2)
    expect(fake.updated[0]?.tooltip).toBe('Updated')
    expect(fake.updated[1]?.tooltip).toBe('Updated')
    expect(fake.updated[1]?.title).toBe('Workspace')
    expect(fake.destroyed).toEqual(['workspace'])
    expect(tray.isDestroyed).toBe(true)
    await expect(tray.update({ title: 'Disposed' })).rejects.toMatchObject({
      code: 'destroyed',
    })
  })

  test('forwards window operations, releases residency once, and normalizes errors', async () => {
    const fake = makeBackend()
    const runtime = createTrayRuntime(fake.backend)

    expect(await runtime.areAppWindowsVisible()).toBe(true)
    await runtime.hideAppWindows()
    expect(await runtime.areAppWindowsVisible()).toBe(false)
    expect(await runtime.toggleAppWindows()).toBe(true)
    expect(await runtime.showAppWindows()).toBe(true)

    const residency = await runtime.keepAppResident()

    await residency.release()
    await residency.release()
    expect(fake.residencyStarted).toHaveLength(1)
    expect(fake.residencyEnded).toEqual(fake.residencyStarted)

    fake.backend.create = async () => {
      throw new Error('native failure')
    }

    await expect(
      runtime.createTray({
        id: 'failure',
        icon: { type: 'named', name: 'tray.full' },
      }),
    ).rejects.toBeInstanceOf(TrayError)

    await expect(
      runtime.createTray({
        id: 'failure',
        icon: { type: 'named', name: 'tray.full' },
      }),
    ).rejects.toMatchObject({ code: 'registration-failed' })
  })
})

test('concurrent residency releases share a failure and retry the original hold', async () => {
  const { backend, residencyStarted } = makeBackend()
  const attempts: string[] = []

  backend.endResidency = async (token) => {
    attempts.push(token)
    if (attempts.length === 1) {
      throw new Error('release failed')
    }
  }

  const hold = await createTrayRuntime(backend).keepAppResident()
  const results = await Promise.allSettled([hold.release(), hold.release()])

  expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected'])
  expect(attempts).toEqual(residencyStarted)
  await hold.release()
  await hold.release()
  expect(attempts).toEqual([...residencyStarted, ...residencyStarted])
})
