import { Lightbox, useLightbox } from 'onyxia/lightbox'

const media = [{ src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2240%22%3E%3C/svg%3E', alt: 'Photo', width: 64, height: 40 }]

export default function LightboxSpringExample() {
  const gallery = useLightbox({ media })
  return (
    <main>
      <button {...gallery.getTriggerProps(0)} style={{ width: 80, height: 80 }}>Open gallery</button>
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen} index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} transition={{ type: 'spring', stiffness: 70, damping: 16, mass: 1 }} />
    </main>
  )
}
