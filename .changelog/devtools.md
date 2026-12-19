---
hype: 70
---

### DevTools moves to its own package

**Breaking change.** Install `@onyxia-js/devtools` and replace the `onyxia/devtools` prefix in imports and plugin configuration. Keep existing suffixes such as `/bridge` and `/ui`. See the [DevTools guide](https://github.com/onyxia-js/devtools) for setup.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins: [devtoolsPlugin({ instrumentation: ['@onyxia-js/devtools/workspace'] })],
  },
}
```
