---
hype: 35
---

### Use the default Lottie renderer in custom players

`useLottie` selects the same renderer as `Lottie`. Attach the player to a container and render its surface inside it on web, Android, iOS, and macOS.

```tsx
import { useLottie } from 'onyxia/lottie'

function Preview({ url }: { url: string }) {
  const player = useLottie({ source: { url }, autoPlay: false })
  return (
    <section>
      <div ref={player.attach} style={{ width: 200, height: 200 }}>{player.surface}</div>
      <button onClick={player.play}>Play</button>
    </section>
  )
}
```

See the [Lottie guide](https://github.com/onyxia-js/onyxia/blob/main/src/lottie/README.md).

#### Limitations

Rebuild the Android app to include the native renderer. Local symlink installs need the [sandbox’s Kotlin path configuration](../sandbox/one.config.ts). Linux and Windows require a custom renderer. The built-in web renderer disables expressions by default.
