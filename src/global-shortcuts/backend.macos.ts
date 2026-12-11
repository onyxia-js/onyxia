import { macKeyCode } from 'onyxia/global-shortcuts/accelerator.js'
import type { HotkeyBackend } from 'onyxia/global-shortcuts/backend-types.js'
import * as swift from './native/OnyxiaGlobalShortcuts/GlobalShortcuts.swift'
import type { Accelerator, GlobalShortcutSupport } from 'onyxia/global-shortcuts/types.js'

const carbonModifiers = (accelerator: Accelerator) =>
  (accelerator.meta ? 256 : 0) |
  (accelerator.shift ? 512 : 0) |
  (accelerator.alt ? 2048 : 0) |
  (accelerator.ctrl ? 4096 : 0)

const bindings = new Map<number, () => void>()
const support: GlobalShortcutSupport = {
  supported: true,
  platform: 'macos',
  mechanism: 'carbon',
  assignment: 'exact',
}

swift.OnyxiaGlobalShortcuts.onHotkey((key) => bindings.get(key)?.())

export const backend: HotkeyBackend = {
  platform: 'mac',
  support: async () => ({ ...support }),
  reserved: async (accelerator) => {
    const keyCode = macKeyCode(accelerator.code)

    if (keyCode === null) {
      return null
    }

    try {
      const isReserved = await swift.OnyxiaGlobalShortcuts.isReserved(
        keyCode,
        carbonModifiers(accelerator),
      )

      return isReserved
        ? `The accelerator ${accelerator.text} is already used by an enabled macOS system shortcut.`
        : null
    } catch {
      // Let Carbon registration classify the shortcut if metadata is unavailable.
      return null
    }
  },
  bind: async (request, onPress) => {
    const keyCode = macKeyCode(request.accelerator.code)

    if (keyCode === null) {
      return {
        ok: false,
        error: {
          code: 'invalid-accelerator',
          message: `The key ${request.accelerator.code} cannot be used on macOS.`,
        },
      }
    }

    bindings.set(request.key, onPress)

    let status: number

    try {
      status = await swift.OnyxiaGlobalShortcuts.register(
        request.key,
        keyCode,
        carbonModifiers(request.accelerator),
      )
    } catch (error) {
      bindings.delete(request.key)
      return {
        ok: false,
        error: {
          code: 'unavailable',
          message: `The macOS shortcut service failed: ${error instanceof Error ? error.message : String(error)}`,
        },
      }
    }

    if (status !== 0) {
      bindings.delete(request.key)
      return {
        ok: false,
        error:
          status === -9878
            ? {
                code: 'conflict',
                message: `The accelerator ${request.accelerator.text} is already registered by macOS or another app.`,
              }
            : {
                code: 'unavailable',
                message: `macOS refused ${request.accelerator.text} (Carbon status ${status}).`,
              },
      }
    }

    return {
      ok: true,
      trigger: request.accelerator.text,
      release: async () => {
        bindings.delete(request.key)
        await swift.OnyxiaGlobalShortcuts.unregister(request.key)
      },
    }
  },
  // macOS releases Carbon registrations when the app process exits. Per-owner cleanup uses unregister.
  onExit: () => () => {},
}
