---
hype: 65
---

### Configure DevTools tabs from modules

Choose which tabs appear in the DevTools app with one Bun plugin. On macOS, switch between connected apps in Sessions and stream their console output in Logs by opting in with `connectDevtoolsBridge({ ...options, captureConsole: true })`. The in-app bridge stays at `onyxia/devtools/bridge`. In Logs, press **⌘A** then **⌘C** to copy all visible records. Double-click a search result to see it in the full log history. If you embedded the sample workspace using the old default export from `onyxia/devtools`, import `DevtoolsPreview` from `onyxia/devtools/ui`.

```ts
import { devtoolsPlugin } from 'onyxia/devtools'

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        modules: ['onyxia/devtools/workspace', 'onyxia/devtools/styles'],
      }),
    ],
  },
}
```

[DevTools setup and contribution guide](https://github.com/onyxia-js/onyxia/blob/main/src/devtools/README.md)
