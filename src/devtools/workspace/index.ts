import type { DevtoolsModule } from 'onyxia/devtools/index.js'
import { productionTweaks } from 'onyxia/tweaks/bun/index.js'

/** Contributes the Actions, Tweaks, Logs, and Sessions panels to DevTools. */
export const devtoolsModule: DevtoolsModule = {
  setup: productionTweaks().setup,
  tabs: new URL('./tabs.js', import.meta.url),
}
