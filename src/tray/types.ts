/** A reason the current One host cannot create a system tray item. */
export type TrayUnavailableReason =
  /** The host has no supported tray integration. */
  | 'unsupported-platform'
  /** The macOS host does not expose the required AppKit runtime. */
  | 'unsupported-runtime'

/** Result of {@link getTrayAvailability}. */
export type TrayAvailability =
  | { available: true; platform: 'macos' }
  | { available: false; reason: TrayUnavailableReason; message: string }

/** An icon source resolved by the current host. */
export type TrayIcon =
  | {
      /** Load an image from an absolute file path. PNG is recommended on macOS. */
      type: 'file'
      /** Absolute path to the image. */
      path: string
      /**
       * Render a monochrome template image that adapts to menu bar appearance.
       * @platform macos
       */
      isTemplate?: boolean
    }
  | {
      /** Resolve a system icon name, such as an SF Symbol name on macOS.
       * @platform macos
       */
      type: 'named'
      /** Platform icon name. */
      name: string
    }

/** Per-platform icon overrides. A matching icon is required by the active host. */
export interface TrayPlatformIcons {
  /** Icon used on macOS.
   * @platform macos
   */
  macos?: TrayIcon
  /** Reserved for a future One Linux tray host. */
  linux?: TrayIcon
  /** Reserved for a future One Windows tray host. */
  windows?: TrayIcon
}

/** A native menu action. */
export interface TrayActionItem {
  /** Row type. */
  type: 'action'
  /** Stable key unique among sibling rows. */
  key: string
  /** Host-rendered row label. */
  label: string
  /** Disable the host menu row and block its action. */
  isDisabled?: boolean
  /** Runs when the row is selected. */
  onSelect?: () => void
}

/** A controlled native checkbox row. */
export interface TrayCheckboxItem {
  /** Row type. */
  type: 'checkbox'
  /** Stable key unique among sibling rows. */
  key: string
  /** Host-rendered row label. */
  label: string
  /** Current checked state, owned by the caller. */
  value: boolean
  /** Disable the row and block changes. */
  isDisabled?: boolean
  /** Receives the requested state; call {@link Tray.update} to display it. */
  onValueChange?: (value: boolean) => void
}

/** A choice inside a radio group. */
export interface TrayRadioOption {
  /** Stable key unique among sibling options. */
  key: string
  /** Host-rendered option label. */
  label: string
  /** Selection value; defaults to `key`. */
  value?: string
  /** Disable this option. */
  isDisabled?: boolean
}

/** A controlled radio group rendered using the host's native menu rows. */
export interface TrayRadioGroupItem {
  /** Row type. */
  type: 'radio-group'
  /** Stable key unique among sibling rows. */
  key: string
  /** Optional host-rendered group heading. */
  label?: string
  /** Currently selected option value. */
  value?: string
  /** Disable all options. */
  isDisabled?: boolean
  /** Receives the requested option value; call {@link Tray.update} to display it. */
  onValueChange?: (value: string) => void
  /** Available options. */
  items: readonly TrayRadioOption[]
}

/** A nested native submenu. */
export interface TraySubmenuItem {
  /** Row type. */
  type: 'submenu'
  /** Stable key unique among sibling rows. */
  key: string
  /** Host-rendered submenu label. */
  label: string
  /** Disable the submenu. */
  isDisabled?: boolean
  /** Nested rows. */
  items: readonly TrayMenuItem[]
}

/** A group of rows under a host-rendered heading. */
export interface TraySectionItem {
  /** Row type. */
  type: 'section'
  /** Stable key unique among sibling rows. */
  key: string
  /** Host-rendered heading. */
  label: string
  /** Rows in the section. */
  items: readonly TrayMenuItem[]
}

/** A native separator. */
export interface TraySeparatorItem {
  /** Row type. */
  type: 'separator'
  /** Stable key unique among sibling rows. */
  key: string
}

/** One host-native menu row. The data and callbacks remain app-owned. */
export type TrayMenuItem =
  | TrayActionItem
  | TrayCheckboxItem
  | TrayRadioGroupItem
  | TraySubmenuItem
  | TraySectionItem
  | TraySeparatorItem

/** Options for {@link createTray}. */
export interface TrayOptions {
  /** Stable non-empty identifier. */
  id: string
  /** Single icon or platform overrides. */
  icon: TrayIcon | TrayPlatformIcons
  /** Hover text supported by the host. */
  tooltip?: string
  /** macOS text displayed beside the image.
   * @platform macos
   */
  title?: string
  /** Native menu shown on secondary click, or on any click without `onActivate`. */
  menu?: readonly TrayMenuItem[]
  /** Primary click callback. When set, secondary click opens `menu`. */
  onActivate?: () => void
}

/** Partial tray changes. `undefined` keeps a field; `null` clears nullable fields. */
export interface TrayUpdate {
  /** Replacement icon. */
  icon?: TrayIcon | TrayPlatformIcons
  /** New tooltip or `null` to clear it. */
  tooltip?: string | null
  /** New title or `null` to clear it.
   * @platform macos
   */
  title?: string | null
  /** Replacement menu or `null` to remove it. */
  menu?: readonly TrayMenuItem[] | null
  /** New primary click callback or `null` to remove it. */
  onActivate?: (() => void) | null
}

/** A live native tray item. */
export interface Tray {
  /** Identifier passed to {@link createTray}. */
  readonly id: string
  /** Whether {@link Tray.destroy} has completed. */
  readonly isDestroyed: boolean
  /** Apply partial changes and refresh native menu content. */
  update(changes: TrayUpdate): Promise<void>
  /** Remove the item and release native resources. Idempotent. */
  destroy(): Promise<void>
}

/** Error codes produced by the tray API. */
export type TrayErrorCode =
  | TrayUnavailableReason
  | 'registration-failed'
  | 'invalid-options'
  | 'invalid-icon'
  | 'invalid-menu'
  | 'destroyed'

/** A typed tray or host capability error. */
export class TrayError extends Error {
  /** Stable machine-readable error code. */
  readonly code: TrayErrorCode

  /** Create a tray error with a stable code and readable message. */
  constructor(code: TrayErrorCode, message: string) {
    super(message)
    this.name = 'TrayError'
    this.code = code
  }
}

/** Handle for a macOS app residency hold.
 * @platform macos
 */
export interface AppResidency {
  /** Release the hold. Idempotent. */
  release(): Promise<void>
}
