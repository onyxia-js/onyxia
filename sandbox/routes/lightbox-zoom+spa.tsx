import { Lightbox, useLightbox } from 'onyxia/lightbox'

const photo = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22640%22 height=%22400%22%3E%3Crect width=%22640%22 height=%22400%22 fill=%22blue%22/%3E%3C/svg%3E'
const media = [{ src: photo, alt: 'Photo', width: 640, height: 400 }]

export default function LightboxZoomExample() {
  const gallery = useLightbox({ media })
  return (
    <main style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <button onClick={() => gallery.openAt()}>Open gallery</button>
      <Lightbox
        media={media}
        open={gallery.isOpen}
        onOpenChange={gallery.setOpen}
        index={gallery.index}
        onIndexChange={gallery.goTo}
        renderControls={(controls) => (
          <>
            <button onClick={controls.zoomIn}>Zoom in</button>
            <button onClick={controls.resetZoom}>{controls.zoomed ? 'Reset enlarged image' : 'Image fits'}</button>
            <button onClick={controls.close}>Close</button>
          </>
        )}
      />
    </main>
  )
}
