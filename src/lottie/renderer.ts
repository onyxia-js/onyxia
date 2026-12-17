import { lottieWeb } from './web.js'

// Browsers and bundlers without One's platform suffixes use the SVG renderer.
export function useRenderer(): { engine: typeof lottieWeb; surface: import('react').ReactNode } {
  return { engine: lottieWeb, surface: null }
}
