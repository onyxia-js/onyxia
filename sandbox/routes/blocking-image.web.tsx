import { Head } from 'one'
import { BlockingImage } from 'onyxia/suspense'
import { Component, type ReactNode, Suspense, useState } from 'react'

class ImageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <p role="alert">Could not load the image.</p> : this.props.children
  }
}

export default function BlockingImageExample() {
  const [source, setSource] = useState<string>()
  return (
    <main style={{ padding: 16 }}>
      <Head><title>Blocking image example</title></Head>
      <h1>Blocking image example</h1>
      <button type="button" onClick={() => setSource('/blocking-image-fixture')}>Load image</button>
      <button type="button" onClick={() => setSource('/blocking-image-fixture?broken')}>Load broken image</button>
      {source && (
        <ImageErrorBoundary key={source}>
          <Suspense fallback={<p role="status">Loading image…</p>}>
            <BlockingImage src={source} alt="Sample image" width={64} height={64} />
            <p>Image details</p>
          </Suspense>
        </ImageErrorBoundary>
      )}
    </main>
  )
}
