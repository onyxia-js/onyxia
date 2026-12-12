import { useState } from 'react'
import { Lightbox } from 'onyxia/lightbox'

export default function LightboxErrorExample() {
  const [open, setOpen] = useState(false)
  const [errors, setErrors] = useState(0)
  const [source, setSource] = useState('/missing-lightbox-image.png')
  return (
    <main style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <button type="button" onClick={() => setOpen(true)}>Open broken image</button>
      <button type="button" onClick={() => { setSource(''); setOpen(true) }}>Open empty image</button>
      <Lightbox media={[{ src: source, alt: 'Broken image' }]} open={open} onOpenChange={setOpen} index={0} onIndexChange={() => {}} labels={{ imageError: 'No se pudo cargar.', retryImage: 'Reintentar' }} onImageError={() => setErrors((value) => value + 1)} renderControls={({ close }) => <><output data-testid="errors">{errors}</output><button type="button" onClick={close}>Close</button></>} />
    </main>
  )
}
