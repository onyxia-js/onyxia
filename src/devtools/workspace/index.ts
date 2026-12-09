import type { DevtoolsModule } from '../index.js'
import { setupTweaks } from './production-tweaks.js'

/** Contributes the Actions, Tweaks, Logs, and Sessions panels to DevTools. */
export const devtoolsModule: DevtoolsModule = {
  setup: setupTweaks,
  tabs: new URL('./tabs.js', import.meta.url),
}
