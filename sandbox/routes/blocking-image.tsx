import { getURL } from 'one'
import { BlockingImage, BlockingImages, resetImageError } from 'onyxia/suspense'
import { Component, type ReactNode, Suspense, useState, useTransition } from 'react'

class ImageErrorBoundary extends Component<{ children: ReactNode; onRetry: () => void; selection: string }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(previous: { selection: string }) {
    if (this.state.failed && previous.selection !== this.props.selection) {
      this.setState({ failed: false })
    }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div>
        <p role="alert">Could not load the image.</p>
        <button type="button" onClick={() => {
          this.props.onRetry()
          this.setState({ failed: false })
        }}>Retry</button>
      </div>
    )
  }
}

export default function BlockingImageExample() {
  const fixture = `${getURL()}/blocking-image-fixture`
  const [selection, setSelection] = useState<'single' | 'broken' | 'comparison'>()
  const [pending, startTransition] = useTransition()
  const comparison = [`${fixture}?before`, `${fixture}?after`]
  const source = selection === 'broken' ? `${fixture}?broken` : fixture

  function retry() {
    const failedSources = selection === 'comparison' ? comparison : [source]
    failedSources.forEach(resetImageError)
  }

  return (
    <main style={{ padding: 16 }}>
      <h1>Blocking image example</h1>
      <button type="button" onClick={() => setSelection('single')}>Load image</button>
      <button type="button" onClick={() => setSelection('broken')}>Load broken image</button>
      <button
        type="button"
        onClick={() => startTransition(() => setSelection('comparison'))}
      >
        Load comparison
      </button>
      {pending && <p role="status">Preparing comparison…</p>}
      {selection && (
        <ImageErrorBoundary onRetry={retry} selection={selection}>
          <Suspense fallback={<p role="status">Loading image…</p>}>
            {selection === 'comparison' ? (
              <BlockingImages sources={comparison}>
                <figure>
                  <img src={comparison[0]} alt="Before" width={64} height={64} style={{ opacity: 0.55 }} />
                  <img src={comparison[1]} alt="After" width={64} height={64} />
                  <figcaption>Before and after</figcaption>
                </figure>
              </BlockingImages>
            ) : (
              <>
                <BlockingImage src={source} alt="Sample image" width={64} height={64} />
                <p>Image details</p>
              </>
            )}
          </Suspense>
        </ImageErrorBoundary>
      )}
    </main>
  )
}
