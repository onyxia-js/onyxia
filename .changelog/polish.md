---
hype: 45
---

### Play Pulsar haptics on press

Choose a preset or custom pattern for pointer down with [Polish](../src/polish/README.md#choose-a-press-haptic). You can also pass either effect directly to Pulsar’s `playHaptic()`.

```tsx
import { PressFeedback } from 'onyxia/polish'

function Next({ next }: { next: () => void }) {
  return (
    <PressFeedback haptic="selection">
      <button onClick={next}>Next</button>
    </PressFeedback>
  )
}
```

#### Limitations

Pulsar effects require a supported iOS or Android device and [platform setup](../src/pulsar/README.md).
