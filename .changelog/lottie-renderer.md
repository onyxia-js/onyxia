---
hype: 35
---

### Use Lottie playback without choosing an engine

`useLottie` selects the same renderer as `Lottie`. Render the returned surface inside the attached host so the same controls work on the web, iOS and macOS.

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

Android, Linux and Windows have no built-in Lottie renderer.
