import type { JSX } from 'one/jsx'
import { useImagesReady } from 'onyxia/suspense/image-loads.js'

/** Attributes for an image that blocks its Suspense boundary on the client. */
export interface BlockingImageProps
  extends Pick<
    JSX.IntrinsicElements['img'],
    'className' | 'style' | 'width' | 'height'
  > {
  /** A single image URL. Use an absolute URL or a root-relative asset path. */
  src: string
  /** Accessible image description, or an empty string for a decorative image. */
  alt: string
}

/**
 * Wait for the image to load before revealing the nearest React
 * Suspense boundary. A failed load reaches the nearest Error Boundary.
 * Server rendering emits a normal image so it can load before hydration.
 *
 * @featured
 */
export function BlockingImage({ src, alt, ...props }: BlockingImageProps) {
  useImagesReady([src])
  return <img {...props} src={src} alt={alt} />
}
