---
hype: 57
---

### UnoCSS Attributify for One

Register the experimental `onyxia/unocss` Bun plugin and import its stylesheet to use utility attributes like `p="x-4 y-2"` on web and native. The plugin generates CSS from your app sources during the build.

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
