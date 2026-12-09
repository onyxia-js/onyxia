import type { DevtoolsModule } from '../index.js'

/** Contributes the Actions, Tweaks, Logs, and Sessions panels to DevTools. */
export const devtoolsModule: DevtoolsModule = {
  tabs: new URL('./tabs.js', import.meta.url),
}
