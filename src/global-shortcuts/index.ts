import { backend } from 'onyxia/global-shortcuts/backend.js'
import { createRegistry } from 'onyxia/global-shortcuts/registry.js'
import type {
  CreateGlobalShortcutsOptions,
  GlobalShortcutSupport,
  GlobalShortcuts,
} from 'onyxia/global-shortcuts/types.js'

export { parseAccelerator } from 'onyxia/global-shortcuts/accelerator.js'
export type * from 'onyxia/global-shortcuts/types.js'

const registry = createRegistry(backend)

/**
 * Report OS-wide shortcut availability, its mechanism and key assignment behavior.
 */
export const getGlobalShortcutSupport: () => Promise<GlobalShortcutSupport> =
  registry.getGlobalShortcutSupport

/**
 * Create an isolated registry for system-wide shortcuts. Call `dispose` when its owner ends.
 */
export const createGlobalShortcuts: (
  options?: CreateGlobalShortcutsOptions,
) => GlobalShortcuts = registry.createGlobalShortcuts
