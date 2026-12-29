import { describe, expect, test } from 'bun:test'

import { parseAccelerator } from '../src/global-shortcuts/accelerator.js'
import { backend as androidBackend } from '../src/global-shortcuts/backend.android.js'
import { backend as iosBackend } from '../src/global-shortcuts/backend.ios.js'
import { backend as linuxBackend } from '../src/global-shortcuts/backend.linux.js'
import { backend as webBackend } from '../dist/global-shortcuts/backend.web.js'
import type { HotkeyBackend } from '../src/global-shortcuts/backend-types.js'
import { unsupportedBackend } from '../src/global-shortcuts/backend-unsupported.js'
import { createRegistry } from '../src/global-shortcuts/registry.js'

describe('global shortcut accelerators', () => {
  test('normalizes aliases and resolves Mod by target', () => {
    const mac = parseAccelerator('mod+shift+keyk', { platform: 'mac' })
    const linux = parseAccelerator('ctrl+shift+KEYK', { platform: 'linux' })

    expect(mac).toMatchObject({
      ok: true,
      accelerator: { text: 'Shift+Meta+KeyK' },
    })

    expect(linux).toMatchObject({
      ok: true,
      accelerator: { text: 'Ctrl+Shift+KeyK' },
    })
  })

  test('rejects ambiguous and modifier-free typing keys', () => {
    expect(parseAccelerator('k', { platform: 'mac' })).toMatchObject({
      ok: false,
      error: { code: 'invalid-accelerator' },
    })

    expect(parseAccelerator('Shift+KeyK', { platform: 'mac' })).toMatchObject({
      ok: false,
      error: { code: 'invalid-accelerator' },
    })

    expect(parseAccelerator('F13', { platform: 'mac' })).toMatchObject({
      ok: true,
      accelerator: { text: 'F13' },
    })
  })
})

describe('global shortcut registry', () => {
  test('reports unsupported registration without pretending it succeeded', async () => {
    const registry = createRegistry(
      unsupportedBackend('linux', 'No GTK shortcut extension is available.'),
    )

    const support = await registry.getGlobalShortcutSupport()

    expect(support).toMatchObject({
      supported: false,
      platform: 'linux',
      mechanism: 'none',
    })

    const result = await registry.createGlobalShortcuts().register({
      id: 'quick-entry',
      accelerator: 'Ctrl+KeyK',
      onPress() {},
    })

    expect(result).toMatchObject({ ok: false, error: { code: 'unsupported' } })
    expect(await linuxBackend.support()).toMatchObject({
      supported: false,
      platform: 'linux',
      mechanism: 'none',
      reason: expect.stringContaining('GTK/D-Bus'),
    })

    expect(await webBackend.support()).toMatchObject({
      supported: false,
      platform: 'web',
      mechanism: 'none',
    })

    expect(await iosBackend.support()).toMatchObject({
      supported: false,
      platform: 'mobile',
      mechanism: 'none',
    })

    expect(await androidBackend.support()).toMatchObject({
      supported: false,
      platform: 'mobile',
      mechanism: 'none',
    })
  })

  test('routes activation, prevents conflicts and releases deterministically', async () => {
    const active = new Map<number, () => void>()
    let released = 0
    const backend: HotkeyBackend = {
      platform: 'mac',
      support: async () => ({
        supported: true,
        platform: 'macos',
        mechanism: 'carbon',
        assignment: 'exact',
      }),
      reserved: async (accelerator) =>
        accelerator.text === 'Alt+Meta+KeyY' ? 'The operating system owns this shortcut.' : null,
      bind: async (request, onPress) => {
        active.set(request.key, onPress)
        return {
          ok: true,
          trigger: request.accelerator.text,
          release: async () => {
            active.delete(request.key)
            released += 1
          },
        }
      },
      onExit: () => () => {},
    }

    const registry = createRegistry(backend)
    const errors: unknown[] = []
    const shortcuts = registry.createGlobalShortcuts({
      onError: (error) => errors.push(error),
    })

    const reserved = await shortcuts.register({
      id: 'switch-apps',
      accelerator: 'Meta+Tab',
      onPress() {},
    })

    expect(reserved).toMatchObject({ ok: false, error: { code: 'reserved' } })

    const dynamicallyReserved = await shortcuts.register({
      id: 'os-owned',
      accelerator: 'Meta+Alt+KeyY',
      onPress() {},
    })

    expect(dynamicallyReserved).toMatchObject({
      ok: false,
      error: {
        code: 'reserved',
        message: 'The operating system owns this shortcut.',
      },
    })

    let presses = 0
    const first = await shortcuts.register({
      id: 'quick-entry',
      accelerator: 'Mod+Shift+Space',
      onPress: () => {
        presses++
        throw new Error('press failed')
      },
    })

    expect(first.ok).toBe(true)
    if (!first.ok) {
      return
    }

    expect(shortcuts.list().map(({ id }) => id)).toEqual(['quick-entry'])

    active.values().next().value?.()
    expect(presses).toBe(1)
    expect(errors).toHaveLength(1)

    const conflict = await registry.createGlobalShortcuts().register({
      id: 'another',
      accelerator: 'Meta+Shift+Space',
      onPress() {},
    })

    expect(conflict).toMatchObject({ ok: false, error: { code: 'conflict' } })

    expect(await shortcuts.unregister(first.shortcut.id)).toBe(true)
    expect(await first.shortcut.unregister()).toBe(false)

    const second = await shortcuts.register({
      id: 'another-binding',
      accelerator: 'Ctrl+Alt+KeyJ',
      async onPress() {
        throw new Error('async press failed')
      },
    })

    expect(second.ok).toBe(true)
    active.values().next().value?.()
    await Promise.resolve()
    expect(errors[1]).toEqual(new Error('async press failed'))
    await shortcuts.unregisterAll()
    expect(shortcuts.list()).toHaveLength(0)
    await shortcuts.dispose()
    await shortcuts.dispose()
    expect(released).toBe(2)
    expect(
      await shortcuts.register({
        id: 'late',
        accelerator: 'Ctrl+KeyK',
        onPress() {},
      }),
    ).toMatchObject({
      ok: false,
      error: { code: 'disposed' },
    })
  })

  test('reports handler errors and releases a bind that completes after disposal', async () => {
    let finishBind: ((outcome: Awaited<ReturnType<HotkeyBackend['bind']>>) => void) | undefined

    let bindStarted: (() => void) | undefined
    const started = new Promise<void>((resolve) => {
      bindStarted = resolve
    })

    let released = 0
    const backend: HotkeyBackend = {
      platform: 'mac',
      support: async () => ({
        supported: true,
        platform: 'macos',
        mechanism: 'carbon',
        assignment: 'exact',
      }),
      bind: async () => {
        bindStarted?.()
        return await new Promise((resolve) => {
          finishBind = resolve
        })
      },
      onExit: () => () => {},
    }

    const registry = createRegistry(backend)
    const shortcuts = registry.createGlobalShortcuts()

    const pending = shortcuts.register({
      id: 'quick-entry',
      accelerator: 'Meta+KeyK',
      onPress() {},
    })

    await started

    const disposal = shortcuts.dispose()

    finishBind?.({
      ok: true,
      trigger: 'Meta+KeyK',
      release: async () => {
        released += 1
      },
    })

    expect(await pending).toMatchObject({
      ok: false,
      error: { code: 'disposed' },
    })

    await disposal
    expect(released).toBe(1)
  })
})
