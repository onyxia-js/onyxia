---
hype: 42
---

### Preview a slider position without seeking

Use [`Slider` from `onyxia/controls`](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#preview-a-timeline-position) to show a time under the pointer while playback continues. The callback reports a track fraction and clears it with `null`.

```tsx
import { Slider } from 'onyxia/controls'
import { useState } from 'react'

function Timeline({ seconds, seek }: { seconds: number; seek: (time: number) => void }) {
  const [fraction, setFraction] = useState<number | null>(null)
  return (
    <>
      <Slider label="Position" max={60} value={seconds}
        onTrackPreview={setFraction} onValueChange={seek} />
      {fraction !== null && <output>{(fraction * 60).toFixed(1)} s</output>}
    </>
  )
}
```

#### Limitations

Hover requires pointer support. Pressing or dragging still changes the value, including on touchscreens.
