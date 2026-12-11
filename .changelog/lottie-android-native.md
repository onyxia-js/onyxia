---
hype: 58
---

### Render Lottie natively on Android

Android playback now uses Airbnb's native Lottie renderer instead of a WebView. Add the Lottie Android Gradle dependency to `one.config.ts` and build with One's Android source build.

```tsx
import { Lottie } from 'onyxia/lottie'

export function IntroAnimation({ url }: { url: string }) {
  return <Lottie source={{ url }} loop />
}
```

See the [Lottie usage guide](../src/lottie/README.md) for Android setup and playback details.

#### Limitations

- The default native renderer supports iOS, macOS, and Android; web uses SVG rendering. Linux and Windows need an app-supplied engine.
- Android requires One's Android source build and the Lottie Gradle dependency shown above.
