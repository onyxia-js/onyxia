import { Lightbox, useLightbox } from 'onyxia/lightbox'
import photo from '../assets/image-crop-fixture.png'

const media = [
  { src: photo, alt: 'Color grid', width: 640, height: 400, caption: 'First photo' },
  { src: photo, alt: 'Second color grid', width: 640, height: 400, caption: 'Second photo' },
  { src: '/video/clip.webm', alt: 'Sample video', type: 'video' as const, poster: photo },
]

export default function LightboxExample() {
  const gallery = useLightbox({ media })
  return (
    <main style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <h1>Lightbox</h1>
      <button type="button" {...gallery.getTriggerProps(0)}>Open photos</button>
      <button type="button" {...gallery.getTriggerProps(1)}>Open second photo</button>
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen} index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} showThumbnails />
    </main>
  )
}
