---
hype: 55
---

### Link native modules from imports

Upgrade the One CLI and npm package together to a release with import-based native discovery. Remove manual Android module entries and rebuild. This app uses haptics and recording without linking Lottie.

```ts
import { playHaptic } from 'onyxia/pulsar'
import { createAudioRecorder } from 'onyxia/recorder'

export async function record() {
  const recorder = createAudioRecorder()
  await playHaptic('selection')
  await recorder.start()
  return recorder
}
```

See the [Pulsar](../src/pulsar/README.md), [recorder](../src/recorder/README.md), and [Lottie](../src/lottie/README.md) guides.

#### Limitations

Apps still need to declare microphone access for recording. Re-exporting a native module can also include it in the build.
