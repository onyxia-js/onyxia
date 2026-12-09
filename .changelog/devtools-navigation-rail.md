---
hype: 55
---

### DevTools tabs move to a left rail

Switch panels directly from the icon rail in the macOS app and web preview. Focus a tab to see its label and use Up or Down to move between panels. Panel state stays available when you switch back.

Custom tab contributions must now provide an `icon`. Use a built-in Tabler icon name, as shown below, or a custom React icon component. If you passed `visibleCount` to `WorkspaceTabs`, remove it. The rail scrolls when the window runs out of room.

```tsx
import type { DevtoolsTab } from 'onyxia/devtools/ui'

export const devtoolsTabs: readonly DevtoolsTab[] = [
  {
    id: 'connection',
    label: 'Connection',
    icon: 'sessions',
    Panel: ({ mode }) => <p>Connection mode: {mode}</p>,
  },
]
```

See the [DevTools UI guide](../src/devtools/ui/README.md) for setup and a custom icon example.
