import { useLightboxInteraction } from 'onyxia/lightbox'

export default function HeadlessLightboxExample() {
  const view = useLightboxInteraction({
    open: true,
    index: 0,
    count: 1,
    imageWidth: 640,
    imageHeight: 400,
    trackMotionInReact: false,
    onIndexChange: () => {},
    onClose: () => {},
  })
  return (
    <main style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div ref={view.ref} style={{ width: 320, height: 280 }} />
      <button onClick={view.zoomIn}>Zoom in</button>
      <button onClick={view.resetZoom}>{view.zoomed ? 'Reset enlarged image' : 'Image fits'}</button>
    </main>
  )
}
