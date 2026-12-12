---
hype: 20
---

### Animate UI SDK parts with One motion

Mapped UI SDK parts now apply One motion values to their host elements, including when using an element as the custom renderer.

```tsx
import { toggle } from '@ui-sdk/core/toggle'
import { useValue } from 'one/values'
import { createParts } from 'onyxia/ui-sdk'

const { Root: MuteButton } = createParts(toggle, { root: 'button' })

export function AudioControls() {
  const opacity = useValue(1)
  return <MuteButton motion={{ opacity }}>Mute</MuteButton>
}
```

See the [UI SDK usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/ui-sdk/README.md) for setup and custom rendering.

#### Limitations

Custom render functions must pass the supplied props to a One element to apply motion.
