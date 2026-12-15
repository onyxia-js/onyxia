---
hype: 78
---

### Add interaction feedback to One controls

Set shared press and keyboard focus styles with the experimental [Polish primitives](../src/polish/README.md). The button keeps its usual click handler.

```tsx
import { FocusRing, PolishProvider, PressFeedback } from 'onyxia/polish'

function Save({ save }: { save: () => void }) {
  return (
    <PolishProvider
      press={{ scale: 0.98, haptic: 'light' }}
      focusRing={{ width: 3, offset: 2, color: '#4676ef' }}
    >
      <FocusRing>
        <PressFeedback>
          <button onClick={save}>Save</button>
        </PressFeedback>
      </FocusRing>
    </PolishProvider>
  )
}
```

Slide a confirmation into view and let One’s `Presence` keep it mounted until the exit finishes.

```tsx
import { Presence } from 'one/ui'
import { transitions } from 'onyxia/polish'

function Banner({ visible }: { visible: boolean }) {
  return (
    <Presence>
      {visible && (
        <aside key="saved" {...transitions.slide({ direction: 'up', distance: 6, enter: 160, exit: 100 })}>
          Saved to device
        </aside>
      )}
    </Presence>
  )
}
```

Let people drag a panel down or close it with a button. Both paths call the same app handler.

```tsx
import { DragDismiss } from 'onyxia/polish'

function Panel({ close }: { close: () => void }) {
  return <DragDismiss direction="down" threshold={0.6} snaps={[0.25]} onDismiss={close}>
    <button onClick={close}>Close panel</button>
  </DragDismiss>
}
```

#### Limitations

The app removes the panel after dismissal. Haptics depend on device support.
