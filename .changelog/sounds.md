---
hype: 55
---

### Play short sound effects

Create a bank of named sounds, overlap voices with per-play volume, and bound simultaneous playback. The bank stops and releases its players when disposed.

```ts
import { createSoundBank } from 'onyxia/sounds'

const sounds = createSoundBank({ maxVoices: 4 })
await sounds.load('tap', 'https://example.com/tap.wav')
function onTap() {
  void sounds.play('tap', { volume: 0.5 })
}
```

See the [sounds guide](https://github.com/onyxia-js/onyxia/blob/main/src/sounds/README.md) for lifetime management and platform behavior.

#### Limitations

Windows is unsupported. Browsers may require a user gesture. Supported formats, source URIs, and latency depend on the One host and its audio backend.
