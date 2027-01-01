---
hype: 72
---

### Pick web elements and catch startup logs in DevTools

Choose a connected app directly in the desktop viewer. In **Styles**, select **Pick element** and hover over a web element to see its name or selector and dimensions before clicking. Open **Logs** to see console messages captured while the bridge connects.

```ts
import { connectDevtoolsBridge, type DevtoolsBridgeOptions } from '@onyxia-js/devtools/bridge'
import { createWebDevtoolsInspector } from '@onyxia-js/devtools/bridge/web'

export function inspectDevelopmentApp(options: DevtoolsBridgeOptions) {
  return connectDevtoolsBridge({
    ...options,
    captureConsole: true,
    inspector: createWebDevtoolsInspector(),
  })
}
```

The [web preview](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#preview-and-test) keeps sample edits separate. Change a tweak, switch apps in **Sessions**, then switch back to resume editing.

```sh
cd devtools
bun run web
```

See the [bridge guide](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md) for pairing and cleanup.

#### Limitations

Open the viewer before pairing to receive the latest 32 console entries captured during startup. Preview edits last until the page reloads.
