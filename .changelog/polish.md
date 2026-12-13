---
hype: 78
---

### Add interaction feedback to One controls

The experimental [Polish primitives](../src/polish/README.md) let you opt into tactile buttons, keyboard focus rings, coordinated transitions and drag dismissal in One apps. Set shared defaults with `PolishProvider`, tune motion in DevTools and combine feedback on semantic controls with `composeProps`. Use transition recipes with One’s `Presence`, animate changing digits, and reveal clipped text on demand.

```tsx
import { FocusRing, PressFeedback } from 'onyxia/polish'

function Save({ save }: { save: () => void }) {
  return (
    <FocusRing>
      <PressFeedback>
        <button onClick={save} style={{ minHeight: 44 }}>Save</button>
      </PressFeedback>
    </FocusRing>
  )
}
```

#### Limitations

Apps own overlay placement, selection and removal after dismissal. Hold feedback leaves action confirmation to the app. Haptics depend on device support.
