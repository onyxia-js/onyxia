---
hype: 70
---

### DevTools moves to its own package

**Breaking change.** Replace `onyxia/devtools` with `@onyxia-js/devtools` and keep the same suffix for imports such as `/bridge` and `/ui`. The [DevTools guide](https://github.com/onyxia-js/devtools) covers the standalone app and sandbox.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins: [devtoolsPlugin({ instrumentation: ['@onyxia-js/devtools/workspace'] })],
  },
}
```
