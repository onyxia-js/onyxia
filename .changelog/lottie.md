---
hype: 50
---

### Play Lottie animations

Play Lottie JSON compositions with controls for progress, speed, and looping. Playback uses native Lottie on iOS and macOS and SVG on web and Android.

```tsx
import { Lottie } from "onyxia/lottie";

export function IntroAnimation() {
  return <Lottie source={{ url: "/intro.json" }} speed={1.5} loop />;
}
```

See the [lottie usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/lottie/README.md).
