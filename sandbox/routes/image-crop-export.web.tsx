import { One } from 'one'
import { getCropPixelBounds, ImageCrop, type Crop } from 'onyxia/image-crop'
import { useEffect, useRef, useState } from 'react'
import sampleSrc from '../assets/image-crop-fixture.png'

const image = { width: 640, height: 400 }
type ExportResult = { uri: string; summary: string }
type ExportState =
  | { status: 'idle' | 'encoding' | 'failed' }
  | { status: 'ready'; result: ExportResult }

export default function ImageCropExportExample() {
  const [crop, setCrop] = useState<Crop>({
    unit: 'px',
    x: 100,
    y: 80,
    width: 160,
    height: 160,
  })
  const [state, setState] = useState<ExportState>({ status: 'idle' })
  const resources = useRef<{ request?: AbortController; uri?: string }>({})

  useEffect(() => {
    const current = resources.current
    return () => {
      current.request?.abort()
      if (current.uri) URL.revokeObjectURL(current.uri)
    }
  }, [])

  async function encode(selection: Crop) {
    const current = resources.current
    if (current.request) return
    const bounds = getCropPixelBounds(selection, image)
    if (!bounds) return

    const request = new AbortController()
    current.request = request
    if (current.uri) {
      URL.revokeObjectURL(current.uri)
      current.uri = undefined
    }
    setState({ status: 'encoding' })
    try {
      const { x, y, width, height } = bounds
      const output = await One.ImageManipulator.transform(sampleSrc, {
        crop: { x, y, width, height },
        format: 'png',
      })
      if (request.signal.aborted) {
        URL.revokeObjectURL(output.uri)
        return
      }
      current.uri = output.uri
      setState({
        status: 'ready',
        result: {
          uri: output.uri,
          summary: `Crop ${x}, ${y}, ${width}, ${height}. PNG ${output.width} × ${output.height}, ${output.size} bytes.`,
        },
      })
    } catch {
      if (!request.signal.aborted) setState({ status: 'failed' })
    } finally {
      current.request = undefined
    }
  }

  return (
    <main style={{ padding: 16 }}>
      <h1>Export a crop</h1>
      <ImageCrop
        src={sampleSrc}
        alt="Color grid"
        width={320}
        height={220}
        imageWidth={image.width}
        imageHeight={image.height}
        crop={crop}
        onChange={setCrop}
        aspect={1}
        renderControls={({ disabled, nudge, pixelCrop }) => (
          <div>
            <button
              type="button"
              disabled={disabled}
              onClick={() => nudge('move', 8, 0)}
            >
              Move right
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => nudge('se', -8, -8)}
            >
              Shrink crop
            </button>
            <button
              type="button"
              disabled={disabled || state.status === 'encoding'}
              onClick={() => encode(pixelCrop)}
            >
              Encode PNG
            </button>
          </div>
        )}
      />
      {state.status === 'encoding' && <p role="status">Encoding PNG…</p>}
      {state.status === 'failed' && (
        <p role="alert">Could not encode the crop.</p>
      )}
      {state.status === 'ready' && (
        <>
          <p role="status">{state.result.summary}</p>
          <a href={state.result.uri} download="crop.png">
            Download PNG
          </a>
        </>
      )}
    </main>
  )
}
