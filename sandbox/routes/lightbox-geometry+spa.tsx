import { useRef, useState } from 'react'
import { measureTrigger } from '../../src/lightbox/trigger-geometry'
import photo from '../assets/image-crop-fixture.png'

export default function LightboxGeometryExample() {
  const trigger = useRef<HTMLElement | null>(null)
  const [result, setResult] = useState('pending')
  return (
    <main>
      <div style={{ width: 60, height: 80, overflow: 'hidden' }}>
        <button ref={trigger} style={{ width: 100, height: 100, borderRadius: 12 }}>
          <img src={photo} alt="Thumbnail" style={{ width: 100, height: 100, objectFit: 'contain', objectPosition: '0% 100%' }} />
        </button>
      </div>
      <button onClick={() => setResult(JSON.stringify(measureTrigger(trigger.current!)))}>
        Measure thumbnail
      </button>
      <output data-testid="geometry">{result}</output>
    </main>
  )
}
