import { useRef } from 'react'
import { Lightbox, useLightbox } from 'onyxia/lightbox'

const media = [{ src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2240%22%3E%3C/svg%3E', alt: 'Photo', width: 64, height: 40 }]

export default function LightboxFocusExample() {
  const gallery = useLightbox({ media })
  const target = useRef<HTMLButtonElement>(null)
  return (
    <main>
      <button ref={target} data-testid="return-target">Return to album</button>
      <button onClick={() => gallery.openAt(0)}>Open gallery</button>
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen} index={gallery.index} onIndexChange={gallery.goTo} finalFocusRef={target} />
    </main>
  )
}
