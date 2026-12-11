import { describe, expect, test } from 'bun:test'

import {
  createTray,
  getTrayAvailability,
  showAppWindows,
  TrayError,
} from '../src/tray/index.js'

describe('system tray capability', () => {
  test('reports unavailable on the non-One macOS runtime used by Bun tests', async () => {
    const result = await getTrayAvailability()

    expect(result.available).toBe(false)
    if (!result.available) {
      expect(result.reason).toBe('unsupported-platform')
    }
  })

  test('rejects invalid menu data before contacting a platform backend', async () => {
    await expect(
      createTray({
        id: 'invalid',
        icon: { type: 'named', name: 'tray.full' },
        menu: [
          { type: 'action', key: 'duplicate', label: 'First' },
          { type: 'action', key: 'duplicate', label: 'Second' },
        ],
      }),
    ).rejects.toMatchObject({ name: 'TrayError', code: 'invalid-menu' })

    await expect(
      createTray({
        id: 'invalid-icon',
        icon: { type: 'file', path: 'tray.png' },
      }),
    ).rejects.toMatchObject({ name: 'TrayError', code: 'invalid-icon' })
  })

  test('fails unsupported native operations explicitly', async () => {
    await expect(
      createTray({
        id: 'unsupported',
        icon: { type: 'named', name: 'tray.full' },
      }),
    ).rejects.toBeInstanceOf(TrayError)

    await expect(showAppWindows()).rejects.toMatchObject({
      code: 'unsupported-platform',
    })
  })
})
