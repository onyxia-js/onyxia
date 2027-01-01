---
hype: 78
---

### Compare component states in the browser and on macOS

Try two checkout flows side by side with separate in-memory carts. In the [browser mockup](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#review-a-mockup-in-a-browser), each named export gets its own module instances. Add this plugin to `one.config.ts` to replace the checkout service only in previews.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

const plugin = devtoolsPlugin({
  root: import.meta.dir,
  modules: ['@onyxia-js/devtools/preview'],
  previews: { mocks: { './app/checkout': './mocks/checkout.ts' } },
})
```

Open the [checkout draft](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#open-and-revise-the-draft) from your app directory.

```sh
bun run onyxia-preview open temp/mockups/Checkout.preview.tsx
# When finished
bun run onyxia-preview stop
```

In the [macOS preview window](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#component-previews-on-macos), open a single example to run commands with inputs and inspect Panda CSS classes. Try **Counter → Interactive** in the sandbox, set **start** to `7` in **Set starting value** and run it. **Clear logs** clears the messages while the counter stays at 7.

```sh
cd devtools
bun run preview
```

Try a [color tweak](https://github.com/onyxia-js/onyxia/blob/main/src/tweaks/README.md) and an async action in the same preview. **Refresh** stays busy until the promise settles. If it fails, the error appears beside the action so you can retry.

```tsx
import { usePreview } from '@onyxia-js/devtools/preview'
import { useTweak } from 'onyxia/tweaks'
import { useEffect } from 'react'

function Report({ refresh }: { refresh: () => Promise<void> }) {
  const color = useTweak('#2563eb', { name: 'Accent', input: { type: 'color' } })
  const scope = usePreview()
  useEffect(() => scope.register('Refresh', refresh), [scope, refresh])
  return <span style={{ color }}>Report</span>
}
```

#### Limitations

Browser canvases share same-origin storage and cookies. Unmocked services can still run. The native preview window requires macOS. Its inspector skips style calls that exceed the snapshot limit.
