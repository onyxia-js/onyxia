---
hype: 57
---

### UnoCSS Attributify for One

Register the experimental UnoCSS plugin in `one.config.ts` to generate CSS at build time.

```ts
import { unoCSSPlugin } from 'onyxia/unocss'

export default {
  bun: {
    plugins: [unoCSSPlugin()],
  },
}
```

Import the generated stylesheet and use utility attributes on web and native.

```tsx
/** @jsxImportSource react */
import 'onyxia:uno.css'

export function Notice() {
  return <div p="x-4 y-2">Ready</div>
}
```

See the [UnoCSS guide](../src/unocss/README.md) for peer installation, the stylesheet import, and JSX setup.

#### Limitations

Bare utility props require the React JSX pragma in each file that uses them. Use explicit string values and CSS utilities supported by the target host.
