import { useState } from 'react'
import { Lightbox, useLightbox } from 'onyxia/lightbox'

const photo = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22640%22 height=%22400%22%3E%3Crect width=%22640%22 height=%22400%22 fill=%22blue%22/%3E%3C/svg%3E'
const media = [
  { src: photo, alt: 'First photo', width: 640, height: 400 },
  { src: photo, alt: 'Second photo', width: 640, height: 400 },
]

export default function ScrollGalleryExample() {
  const gallery = useLightbox({ media })
  const [moved, setMoved] = useState(false)
  return (
    <main style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div role="region" aria-label="Source gallery" data-testid="source-scroll" onScroll={(event) => setMoved(event.currentTarget.scrollTop > 400)} style={{ height: 120, width: 180, overflow: 'auto' }}>
        <button {...gallery.getTriggerProps(0)}>Open first photo</button>
        <div style={{ height: 800 }} />
        <button {...gallery.getTriggerProps(1)}>Open second photo</button>
      </div>
      <button>{moved ? 'Gallery moved' : 'Gallery stationary'}</button>
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen} index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} triggerScroll="instant" renderControls={({ next, close }) => <><button onClick={next}>Next</button><button>{moved ? 'Source moved' : 'Source stationary'}</button><button onClick={close}>Close</button></>} />
    </main>
  )
}
