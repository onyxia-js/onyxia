---
hype: 58
---

### Pick and inspect web elements in DevTools

Open **Styles → Pick element** in DevTools and click an element in the connected browser. The inspector shows editable **Tweaks**, read-only **Props**, then computed **Styles** and matching Panda CSS calls.

```ts
import { connectDevtoolsBridge, type DevtoolsBridgeOptions } from 'onyxia/devtools/bridge'
import { createWebDevtoolsInspector } from 'onyxia/devtools/bridge/web'

export function attachWebDevtools(options: DevtoolsBridgeOptions) {
  return connectDevtoolsBridge({ ...options, inspector: createWebDevtoolsInspector() })
}
```

In both the inspector and the session-wide **Tweaks** tab, use a slider or type an exact value for bounded numbers. Hex colors open a color picker with opacity, and booleans use a switch.

See the [web inspector guide](src/devtools/bridge/web/README.md) to register props and tweaks.
