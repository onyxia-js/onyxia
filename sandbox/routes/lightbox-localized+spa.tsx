import { Lightbox, useLightbox, type LightboxMedia } from 'onyxia/lightbox'
import photo from '../assets/image-crop-fixture.png'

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
