import { getURL } from 'one'
import { Fonts } from 'one/ui'
import {
  BlockingBackgroundImage,
  BlockingFonts,
  BlockingVideoPoster,
  preloadFonts,
} from 'onyxia/suspense'
import { Suspense, useState } from 'react'

function FontSample() {
  return <p style={{ fontFamily: 'OnyxiaTest' }}>{Fonts.isLoaded('OnyxiaTest') ? 'Font ready' : 'Font missing'}</p>
}

export default function BlockingAssetsExample() {
  const [selection, setSelection] = useState<'background' | 'fonts' | 'video'>()
  const image = `${getURL()}/blocking-image-fixture`
  const fonts = { OnyxiaTest: `${getURL()}/blocking-font-fixture` }

  return (
    <main style={{ padding: 16 }}>
      <h1>Blocking assets</h1>
      <button type="button" onClick={() => setSelection('background')}>Load background</button>
      <button type="button" onClick={() => {
        void preloadFonts(fonts)
        setSelection('fonts')
      }}>Load font</button>
      <button type="button" onClick={() => setSelection('video')}>Load video poster</button>
      <Suspense fallback={<p role="status">Loading asset…</p>}>
        {selection === 'background' && (
          <BlockingBackgroundImage src={image} style={{ padding: 32 }}>
            <h2>Background ready</h2>
          </BlockingBackgroundImage>
        )}
        {selection === 'fonts' && (
          <BlockingFonts fonts={fonts}>
            <FontSample />
          </BlockingFonts>
        )}
        {selection === 'video' && (
          <figure>
            <BlockingVideoPoster
              src="/blocking-video-fixture.webm"
              poster={image}
              controls
              preload="none"
              width={320}
              height={180}
              data-testid="video-preview"
            />
            <figcaption>Video preview</figcaption>
          </figure>
        )}
      </Suspense>
    </main>
  )
}
