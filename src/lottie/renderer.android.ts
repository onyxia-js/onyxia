import { embedNativeImages } from './native-assets.js'
import { useNativeRenderer } from './native-player.js'

async function load(composition: Record<string, unknown>, signal: AbortSignal) {
  await embedNativeImages(composition, signal)
  return (await import('./android-view.js')).AndroidView
}

export function useRenderer() {
  return useNativeRenderer(load)
}
