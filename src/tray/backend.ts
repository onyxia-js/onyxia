import { type TrayAvailability, TrayError } from 'onyxia/tray/types.js'

const unsupportedMessage =
  'One currently exposes no system tray extension point on this host. Tray items are available on macOS through AppKit.'

function unavailableMessage() {
  return unsupportedMessage
}

/** Fallback used by web, mobile, Linux and Windows until those One hosts expose a tray API. */
export const backend = {
  async availability(): Promise<TrayAvailability> {
    return {
      available: false,
      reason: 'unsupported-platform',
      message: unsupportedMessage,
    }
  },
  async create(_options: NativeTrayOptions): Promise<void> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async update(_id: string, _options: NativeTrayOptions): Promise<void> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async destroy(_id: string): Promise<void> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async showWindows(): Promise<boolean> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async hideWindows(): Promise<void> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async toggleWindows(): Promise<boolean> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async windowsVisible(): Promise<boolean> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async beginResidency(_token: string): Promise<void> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  async endResidency(_token: string): Promise<void> {
    throw new TrayError('unsupported-platform', unavailableMessage())
  },
  subscribe(_handler: (event: NativeTrayEvent) => void): void {},
} satisfies Backend

export interface NativeMenuItem {
  type: string
  key: string
  label?: string
  value?: boolean | string
  isDisabled?: boolean
  token?: string
  items?: NativeMenuItem[]
}

export interface NativeTrayOptions {
  id: string
  icon: {
    type: 'file' | 'named'
    path?: string
    name?: string
    isTemplate?: boolean
  }
  title?: string | null
  tooltip?: string | null
  menu?: NativeMenuItem[] | null
  onActivate?: boolean
}

export type NativeTrayEvent =
  | { id: string; type: 'activate' }
  | { id: string; type: 'action'; token: string }
  | { id: string; type: 'checkbox'; token: string; value: boolean }
  | { id: string; type: 'radio'; token: string; value: string }

export interface Backend {
  availability(): Promise<TrayAvailability>
  create(options: NativeTrayOptions): Promise<void>
  update(id: string, options: NativeTrayOptions): Promise<void>
  destroy(id: string): Promise<void>
  showWindows(): Promise<boolean>
  hideWindows(): Promise<void>
  toggleWindows(): Promise<boolean>
  windowsVisible(): Promise<boolean>
  beginResidency(token: string): Promise<void>
  endResidency(token: string): Promise<void>
  subscribe(handler: (event: NativeTrayEvent) => void): void
}
