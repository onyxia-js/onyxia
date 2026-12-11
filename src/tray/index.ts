import { backend } from 'onyxia/tray/backend.js'
import { createTrayRuntime } from 'onyxia/tray/runtime.js'
import type { AppResidency, Tray, TrayAvailability, TrayOptions } from 'onyxia/tray/types.js'

export type {
  AppResidency,
  Tray,
  TrayActionItem,
  TrayAvailability,
  TrayCheckboxItem,
  TrayErrorCode,
  TrayIcon,
  TrayMenuItem,
  TrayOptions,
  TrayPlatformIcons,
  TrayRadioGroupItem,
  TrayRadioOption,
  TraySectionItem,
  TraySeparatorItem,
  TraySubmenuItem,
  TrayUnavailableReason,
  TrayUpdate,
} from 'onyxia/tray/types.js'

export { TrayError } from 'onyxia/tray/types.js'

const runtime = createTrayRuntime(backend)

/**
 * Report whether the current One host can create a native tray item.
 * @featured
 */
export function getTrayAvailability(): Promise<TrayAvailability> {
  return runtime.getTrayAvailability()
}

/**
 * Create a native status item and retain its handle until {@link Tray.destroy}.
 * @featured
 */
export function createTray(options: TrayOptions): Promise<Tray> {
  return runtime.createTray(options)
}

/** Show and focus existing app windows. Returns false when the app has no eligible window.
 * @platform macos
 */
export function showAppWindows(): Promise<boolean> {
  return runtime.showAppWindows()
}

/** Hide visible app windows without terminating the app.
 * @platform macos
 */
export function hideAppWindows(): Promise<void> {
  return runtime.hideAppWindows()
}

/** Toggle app window visibility and return the resulting visibility.
 * @platform macos
 */
export function toggleAppWindows(): Promise<boolean> {
  return runtime.toggleAppWindows()
}

/** Report whether any eligible app window is visible.
 * @platform macos
 */
export function areAppWindowsVisible(): Promise<boolean> {
  return runtime.areAppWindowsVisible()
}

/**
 * Keep the app as a menu-bar app until the returned handle is released.
 * Configure One desktop with `lastWindowClosed: 'stay'` to keep its process alive.
 * @platform macos
 */
export function keepAppResident(): Promise<AppResidency> {
  return runtime.keepAppResident()
}
