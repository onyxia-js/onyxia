### Play Lottie animations

Use `onyxia/lottie` to load JSON compositions and control playback. The same component uses native Airbnb Lottie on iOS and macOS, and SVG on web and Android.

```tsx
import { Lottie } from "onyxia/lottie";

<Lottie
  source={{ url: "/intro.json" }}
  playing={false}
  progress={0.5}
  speed={1.5}
  loop
  fit="cover"
  onError={(error) => console.error(error)}
/>;
```

Use app-owned controls with the headless player.

```tsx
import { lottieWeb, useLottie } from "onyxia/lottie";

function Preview({ json }: { json: object }) {
  const player = useLottie(
    { source: { data: json }, autoPlay: false },
    lottieWeb,
  );
  return (
    <>
      <div ref={player.attach} style={{ height: 120 }} />
      <button onClick={player.play}>Play</button>
      <output>{player.state.status}</output>
    </>
  );
}
```

See the [Lottie guide](../src/lottie/README.md) for the full API.
