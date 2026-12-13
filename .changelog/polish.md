---
hype: 78
---

### Add interaction feedback to One controls

The experimental [Polish primitives](../src/polish/README.md) let you opt into tactile buttons, keyboard focus rings, coordinated transitions and drag dismissal in One apps.

If you tried the earlier experimental API, replace `Pressable` with `PressFeedback` around your control. Replace `HitArea` with minimum dimensions for reserved space or One’s `--one-hit-slop` for a larger pointer target.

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

For keyed transitions, replace Polish’s `Presence` and `usePresence` with `Presence` from `one/ui` and the `transitions` classes. Replace `StateTransition` with `Swap` and its `effect` prop, `ResizeTransition` with `AutoSize`, and `AnchoredTransition` with `useAnchorOrigin` on your positioned panel.

#### Limitations

Apps own overlay placement, selection and removal after dismissal. Expanded hit areas need space between controls. Haptics depend on device support.
