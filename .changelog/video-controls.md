---
hype: 48
---

### Customize playback buttons and preview seek times

[VideoControls](https://github.com/onyxia-js/onyxia/blob/main/src/video/README.md#use-icons-on-playback-buttons) can show your icons while keeping accessible button names. Omitted icons leave the text visible.

```tsx
import Play from 'icons:heroicons/play'
import Pause from 'icons:heroicons/pause'
import { VideoControls, type VideoController } from 'onyxia/video'

function ClipControls({ player }: { player: VideoController }) {
  return (
    <VideoControls
      player={player}
      labels={{ play: 'Play clip', pause: 'Pause clip' }}
      icons={{
        play: <Play width={18} height={18} aria-hidden />,
        pause: <Pause width={18} height={18} aria-hidden />,
      }}
    />
  )
}
```

For a custom timeline, connect the same player to [Slider](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#preview-a-timeline-position). Hover to see the time without seeking. `onTrackPreview` reports a fraction from 0 to 1 and sends `null` when the pointer leaves.

```tsx
import { Slider } from 'onyxia/controls'
import { useSnapshot } from 'onyxia/valtio'
import type { VideoController } from 'onyxia/video'
import { useState } from 'react'

function Timeline({ player }: { player: VideoController }) {
  const seek = player.getSeekProps(useSnapshot(player.state$))
  const [fraction, setFraction] = useState<number | null>(null)
  return (
    <>
      <Slider label="Position" {...seek} onTrackPreview={setFraction} />
      {fraction !== null && <output>{seek.format(fraction * seek.max)}</output>}
    </>
  )
}
```

#### Limitations

Hover requires pointer support. Pressing or dragging still changes the value, including on touchscreens.
