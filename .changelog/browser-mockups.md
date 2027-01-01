---
hype: 78
---

### Compare real app components in browser mockups

DevTools opens named preview exports side by side, each with its own module state. Use preview-only service replacements to try real views with sample data.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

const plugin = devtoolsPlugin({
  root: import.meta.dir,
  modules: ['@onyxia-js/devtools/preview'],
  previews: { mocks: { './app/checkout': './mocks/checkout.ts' } },
})
```

```sh
bun run onyxia-preview open temp/mockups/Checkout.preview.tsx
```

See the [mockup guide](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#review-a-mockup-in-a-browser) for a working example.

#### Limitations

Browser canvases share same-origin storage and cookies. Unmocked services can still run. Use the macOS preview window to check native rendering.
