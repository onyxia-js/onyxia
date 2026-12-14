---
hype: 70
---

### Open full-screen image and video galleries

Open images and videos from thumbnails with the experimental `onyxia/lightbox` module. Swipe between items, pinch to zoom photos, and drag to dismiss. Use the built-in viewer or compose your own layout and style it with CSS or Panda.

```tsx
import { Lightbox, type LightboxMedia } from 'onyxia/lightbox'

export function Gallery({ media }: { media: LightboxMedia[] }) {
  return (
    <Lightbox.Root media={media}>
      <Lightbox.Trigger index={0}>Open gallery</Lightbox.Trigger>
      <Lightbox.Backdrop />
      <Lightbox.Content>
        <Lightbox.Viewport>
          <Lightbox.Media />
        </Lightbox.Viewport>
        <Lightbox.Toolbar>
          <Lightbox.Close />
        </Lightbox.Toolbar>
        <Lightbox.Thumbnails />
      </Lightbox.Content>
    </Lightbox.Root>
  )
}
```

See the [lightbox usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/lightbox/README.md) for setup and customization.

#### Limitations

- Thumbnail transitions use one corner radius and may miss class-based crop or clipping on native hosts without computed styles.
- Video requires a One host with playback support. Clips without posters show a placeholder during swipes.
- Starting a web drag can cancel it if a focused element blurs on One 3.2.2. The interaction passes on One 3.3.5.
- On tested Android builds, the modal can expose background content to accessibility, and short containers can clip accessible video controls. On tested macOS builds, images lack the expected accessibility role. Android pinch zoom and Linux runtime behavior remain unverified.
