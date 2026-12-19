import { useNativeRenderer } from './native-player.js'

async function load() {
  return (await import('./apple-view.js')).AppleView
}

export function useRenderer() {
  return useNativeRenderer(load)
}
