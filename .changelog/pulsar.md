---
hype: 65
---

### Pulsar haptics on iOS and Android

Use Software Mansion Pulsar in One apps for system presets, custom haptic envelopes, and realtime feedback. Android requires a One Android source build and uses One’s system haptics for presets.

```ts
import { playHaptic } from 'onyxia/pulsar'

export const confirmSelection = () => playHaptic('success')
```

See the [Pulsar usage guide](src/pulsar/README.md) for setup and device support.
