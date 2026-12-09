---
hype: 65
---

### Pulsar haptics on iOS

Use Software Mansion Pulsar in One apps for system presets, custom haptic envelopes, and realtime feedback.

```ts
import { playHaptic } from 'onyxia/pulsar'

export const confirmSelection = () => playHaptic('success')
```

See the [Pulsar usage guide](src/pulsar/README.md) for setup and device support.
