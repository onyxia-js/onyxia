---
hype: 45
---

### Play Pulsar haptics on press

Pass a Pulsar preset or custom pattern to [PressFeedback](https://github.com/onyxia-js/onyxia/blob/main/src/polish/README.md#choose-a-press-haptic) to play it on pointer down.

```tsx
import { PressFeedback } from 'onyxia/polish'

function Choices({ choose }: { choose: (id: string) => void }) {
  return (
    <>
      <PressFeedback haptic="selection">
        <button onClick={() => choose('a')}>A</button>
      </PressFeedback>
      <PressFeedback haptic={[{ at: 0, intensity: 0.8 }, { at: 60, intensity: 0 }]}>
        <button onClick={() => choose('b')}>B</button>
      </PressFeedback>
    </>
  )
}
```

#### Limitations

Unsupported effects are silent. Pulsar effects require a supported iOS or Android device and [platform setup](https://github.com/onyxia-js/onyxia/blob/main/src/pulsar/README.md).
