import { Lightbox, useLightbox, type LightboxMedia } from 'onyxia/lightbox'
const photo = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22640%22 height=%22400%22%3E%3Crect width=%22640%22 height=%22400%22 fill=%22blue%22/%3E%3C/svg%3E'

export default function LocalizedLightboxExample() {
  const media: LightboxMedia[] = [
    { src: photo, alt: 'Cuadrícula', width: 640, height: 400, caption: <span>Crédito: <a href="/creator">Autora</a></span> },
    { src: photo, alt: 'Segunda cuadrícula', width: 640, height: 400 },
  ]
  const gallery = useLightbox({ media })
  return <main style={{ paddingTop: 'env(safe-area-inset-top)' }}>
    <button type="button" onClick={() => gallery.openAt()}>Abrir</button>
    <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen}
      index={gallery.index} onIndexChange={gallery.goTo} showThumbnails
      labels={{ dialog: 'Galería', close: 'Cerrar', next: 'Siguiente', thumbnail: (alt) => `Mostrar ${alt}` }} />
  </main>
}
