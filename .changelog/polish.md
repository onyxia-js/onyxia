---
hype: 78
---

### Add interaction feedback to One controls

The experimental [Polish primitives](../src/polish/README.md) let you opt into tactile buttons, keyboard focus rings, coordinated transitions and drag dismissal in One apps.

```tsx
import { FocusRing, Pressable } from 'onyxia/polish'

function Save({ save }: { save: () => void }) {
  return <FocusRing><Pressable onClick={save}>Save</Pressable></FocusRing>
}
```

#### Limitations

Requires the UI SDK peers in the guide. Apps own overlay placement, selection and removal after dismissal. Expanded hit areas need space between controls. Haptics depend on device support.
