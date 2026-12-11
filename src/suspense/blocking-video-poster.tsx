import type { JSX } from 'one/jsx'
import { useImagesReady } from 'onyxia/suspense/image-loads.js'

/** HTML video props with a required preview image. */
export type BlockingVideoPosterProps = JSX.IntrinsicElements['video'] & {
  /** Absolute URL or root-relative asset path to wait for. */
  poster: string
}

/**
 * Reveal an HTML video player once its poster is ready. The mounted
 * player loads and plays the video according to its own media props.
 *
 * @featured
 */
export function BlockingVideoPoster({
  poster,
  ...props
}: BlockingVideoPosterProps) {
  useImagesReady([poster])
  return <video {...props} poster={poster} />
}
