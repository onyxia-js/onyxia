---
hype: 78
---

### Add interaction feedback to One controls

The experimental [Polish primitives](../src/polish/README.md) let you opt into tactile buttons, keyboard focus rings, coordinated transitions and drag dismissal in One apps. Use configurable transition recipes with One’s `Presence`, or call `useTransitions()` to apply scoped motion preferences.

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

Apps own overlay placement, selection and removal after dismissal. Expanded hit areas need space between controls. Haptics depend on device support.
