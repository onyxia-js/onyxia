---
hype: 70
---

### Open full-screen image and video galleries

Use the experimental `onyxia/lightbox` module to page through media, pinch to zoom, dismiss by dragging, and open from registered thumbnails. Images and videos support animated swipe paging and drag dismissal; image gestures settle with springs and pan momentum. Add a thumbnail strip or supply your own controls and viewport behavior with One motion values. The source gallery follows the selected item, and image entries can include responsive sources for web.

```tsx
import { Lightbox, useLightbox, type LightboxMedia } from 'onyxia/lightbox'

export function Gallery({ media }: { media: LightboxMedia[] }) {
  const gallery = useLightbox({ media })
  return (
    <section>
      <button type="button" {...gallery.getTriggerProps(0)}>Open gallery</button>
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen}
        index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} showThumbnails />
    </section>
  )
}
```

See the [lightbox usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/lightbox/README.md) for video, gesture options, and custom rendering.

#### Limitations

Transitions use one radius for all corners. On native hosts without computed thumbnail styles, transitions use rectangular trigger bounds and a centered cover crop; clipping ancestors, custom object positions, and rounded corners are not reflected. A video destination has no preview during a swipe from an adjacent image. Video availability depends on the One host's video backend. Browser interaction and iOS headless behavior are tested; Android, macOS, Linux, and physical-device accessibility are not yet qualified.
