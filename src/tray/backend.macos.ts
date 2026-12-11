import type { Backend, NativeTrayEvent, NativeTrayOptions } from 'onyxia/tray/backend.js'
import { OnyxiaTray } from './native/OnyxiaTray/Tray.swift'
import { type TrayAvailability, TrayError } from 'onyxia/tray/types.js'

let eventHandler: ((event: NativeTrayEvent) => void) | undefined

OnyxiaTray.onEvent((payload) => {
  try {
    eventHandler?.(JSON.parse(payload) as NativeTrayEvent)
  } catch (error) {
    console.error('[onyxia/tray] Could not decode a native tray event.', error)
  }
})

async function ensureSupported() {
  if (!(await OnyxiaTray.isSupported())) {
    throw new TrayError(
      'unsupported-runtime',
      'One did not expose the AppKit tray runtime in this macOS host.',
    )
  }
}

function nativeError(error: unknown): TrayError {
  if (error instanceof TrayError) {
    return error
  }

  const message = error instanceof Error ? error.message : String(error)
  const separator = message.indexOf(':')
  const code = message.slice(0, separator) as TrayError['code']

  if (
    separator > 0 &&
    [
      'invalid-icon',
      'invalid-options',
      'invalid-menu',
      'destroyed',
      'unsupported-runtime',
    ].includes(code)
  ) {
    return new TrayError(code, message.slice(separator + 1).trim())
  }

  return new TrayError('registration-failed', message)
}

/** Native macOS implementation backed by One's Swift source module bridge. */
export const backend: Backend = {
  async availability(): Promise<TrayAvailability> {
    try {
      return (await OnyxiaTray.isSupported())
        ? { available: true, platform: 'macos' }
        : {
            available: false,
            reason: 'unsupported-runtime',
            message:
              'One did not expose the AppKit tray runtime in this macOS host.',
          }
    } catch {
      return {
        available: false,
        reason: 'unsupported-runtime',
        message: 'The macOS AppKit tray module is unavailable in this runtime.',
      }
    }
  },
  async create(options: NativeTrayOptions) {
    await ensureSupported()

    let created: boolean

    try {
      created = await OnyxiaTray.create(options.id, JSON.stringify(options))
    } catch (error) {
      throw nativeError(error)
    }

    if (!created) {
      throw new TrayError(
        'registration-failed',
        `Could not register tray ${options.id}.`,
      )
    }
  },
  async update(id: string, options: NativeTrayOptions) {
    await ensureSupported()

    let updated: boolean

    try {
      updated = await OnyxiaTray.update(id, JSON.stringify(options))
    } catch (error) {
      throw nativeError(error)
    }

    if (!updated) {
      throw new TrayError('registration-failed', `Could not update tray ${id}.`)
    }
  },
  async destroy(id: string) {
    await OnyxiaTray.destroy(id)
  },
  async showWindows() {
    await ensureSupported()
    return OnyxiaTray.showWindows()
  },
  async hideWindows() {
    await ensureSupported()
    OnyxiaTray.hideWindows()
  },
  async toggleWindows() {
    await ensureSupported()
    return OnyxiaTray.toggleWindows()
  },
  async windowsVisible() {
    await ensureSupported()
    return OnyxiaTray.windowsVisible()
  },
  async beginResidency(token: string) {
    await ensureSupported()

    let began: boolean

    try {
      began = await OnyxiaTray.beginResidency(token)
    } catch (error) {
      throw nativeError(error)
    }

    if (!began) {
      throw new TrayError(
        'unsupported-runtime',
        'AppKit rejected the residency hold.',
      )
    }
  },
  async endResidency(token: string) {
    await OnyxiaTray.endResidency(token)
  },
  subscribe(handler) {
    eventHandler = handler
  },
}
