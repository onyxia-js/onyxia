---
hype: 35
---

### Use icons for video playback controls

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
