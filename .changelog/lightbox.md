---
hype: 70
---

### Open full-screen image and video galleries

Open images and videos from thumbnails with the experimental `onyxia/lightbox` module. Swipe between items, pinch to zoom photos, and drag to dismiss. Pass the opening buttons to the viewer so it can animate back to the selected thumbnail.

```tsx
import { Lightbox, useLightbox, type LightboxMedia } from 'onyxia/lightbox'

const media: LightboxMedia[] = [
  { src: '/coast.jpg', alt: 'Coast', width: 1200, height: 800 },
  { type: 'video', src: '/tour.mp4', alt: 'Coastal tour', poster: '/tour.jpg' },
]

function CoastalTour() {
  const gallery = useLightbox({ media })
  return (
    <section>
      {media.map((item, index) => (
        <button key={item.src} {...gallery.getTriggerProps(index)}>
          <img src={item.type === 'video' ? item.poster : item.src} alt={item.alt} />
        </button>
      ))}
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen}
        index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} />
    </section>
  )
}
```

For a custom layout, place the close button in a toolbar and the thumbnail strip below the viewport.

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
- On Android, short containers can clip video controls from the accessibility tree. On macOS, gallery images can be named in the accessibility tree without an image role.
