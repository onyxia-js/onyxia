import { One } from 'one'
import type { LottieEngine } from './types.js'

const engine: LottieEngine<HTMLDivElement> = async () => {
  throw new Error(`Built-in Lottie playback is unavailable on ${One.platform}.`)
}

export function useRenderer() {
  return { engine, surface: null }
}
