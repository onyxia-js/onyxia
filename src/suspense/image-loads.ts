import * as OneApp from 'one'
import { createAssetCache, useAssetLoads } from 'onyxia/suspense/asset-loads.js'

// Only browsers expose an Image constructor with HTML image decoding.
const { Image: BrowserImage } = globalThis as typeof globalThis & {
  Image?: new () => { src: string; decode?: () => Promise<void> }
}

function canLoadImages() {
  if (OneApp.platform === 'web') {
    return typeof BrowserImage === 'function'
  }

  return typeof OneApp.getImageSize === 'function'
}

const imageLoads = createAssetCache(async (src: string) => {
  if (OneApp.platform === 'web' && BrowserImage) {
    const image = new BrowserImage()

    if (typeof image.decode === 'function') {
      image.src = src
      await image.decode()
      return
    }
  }

  await OneApp.getImageSize(src)
})

function getImageLoad(src: string) {
  return imageLoads.load(src, src)
}

/**
 * Start loading an image into the cache shared by the blocking image
 * components and BlockingVideoPoster. The promise rejects on failure.
 * It resolves immediately on the server and on unsupported hosts.
 */
export function preloadImage(src: string): Promise<void> {
  return canLoadImages() ? getImageLoad(src) : Promise.resolve()
}

/**
 * Clear a cached image failure so the same URL can load again. Call this
 * before resetting the Error Boundary that caught the failure.
 */
export function resetImageError(src: string): void {
  imageLoads.resetError(src)
}

export function useImagesReady(sources: readonly string[]) {
  useAssetLoads(canLoadImages, () => sources.map(getImageLoad))
}
