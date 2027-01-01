---
hype: 72
---

### Search startup logs and inspect web layouts in DevTools

Reload a paired app with **Logs** open to start a fresh search. Search by level, time or message, then choose **Show in context** to read the entries around a match. For layout issues, use **Styles → Pick element** to check a web element’s selector and dimensions. Enable both in your [development bridge](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md).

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

In the [sample viewer](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#preview-and-test), search **Tweaks** for `radius appearance` to find Corner radius. Filter **Actions** or **Tweaks** without losing a draft. In **Actions**, browse with Up and Down, paste multiline inputs and choose **Copy result** to share the response or error.

```sh
cd devtools
bun run web
```

#### Limitations

Open the viewer before pairing to receive up to 32 startup console entries. Sample edits last until the page reloads.
