---
hype: 70
---

### Open full-screen image and video galleries

Use the experimental `onyxia/lightbox` module to page through media, pinch to zoom, dismiss by dragging, and open from registered thumbnails. Images and videos support animated swipe paging and drag dismissal; image gestures settle with springs and pan momentum. Add a thumbnail strip or supply your own gallery controls, video transport, and viewport behavior with One motion values and zoom state. The source gallery follows the selected item, image entries can include responsive sources for web, video posters appear in the player and swipe previews, and built-in labels and rich captions can be customized. Configure thumbnail transitions with One timing or physical spring values. Choose a focus target for when the viewer closes with `finalFocusRef`. On iOS, the modal hides background controls from accessibility while it is open. When an image tap hides the toolbar, a Show controls button restores it. The backdrop fades with thumbnail transitions and drag dismissal. Thumbnail openings fall back safely if the selected image fails or changes while dimensions load. Failed images show a retry action and can be observed through `onImageError`. Arrow keys stay with editable fields and video seeking controls. Compose a custom viewer with `Lightbox.Root` and reusable dialog, viewport, media, and thumbnail parts. Use `unstyled` and the Panda slot recipe to apply your app’s theme.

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

Transitions use one radius for all corners. On native hosts without computed styles, inline thumbnail styles are measured but CSS class-based crop, clipping, or rounded corners may be missed. A video without a poster shows a labeled placeholder during a swipe. Video availability depends on the One host's video backend. One 3.2.2 can cancel web drags that blur a focused element; the One 3.3.5 web gesture adapter passes the regression check. Browser interaction, iOS headless behavior, and iOS simulator button navigation, pinch zoom, drag paging and dismissal, and video playback progress are tested; Opening, button and drag paging, drag dismissal, closing, and bundled video playback progress were exercised on macOS, where the tested host exposes gallery images with an unknown accessibility role. On the tested Android host, short ancestor containers can clip video controls from accessibility, and background content remains exposed while the modal is open. Opening, button and swipe paging, zoom controls, and drag dismissal were exercised on a physical Android device; bundled MP4 playback advanced in a full-height fixture. Android pinch zoom, screen-reader interaction, Linux, and other physical-device accessibility are not yet qualified.
