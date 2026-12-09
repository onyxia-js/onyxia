---
hype: 30
---

### Ship tweak defaults automatically with the DevTools workspace

Configure the [DevTools workspace](../src/devtools/workspace/README.md) in your app's build. Production builds use the defaults supplied to `useTweak` without running React hooks or registering live controls. Development builds keep live edits.

```ts
import { devtoolsPlugin } from 'onyxia/devtools'

export default {
  bun: {
    plugins: [devtoolsPlugin({ modules: ['onyxia/devtools/workspace'] })],
  },
}
```
