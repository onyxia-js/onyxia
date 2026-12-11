import type { ReactNode } from 'react'
import { useImagesReady } from 'onyxia/suspense/image-loads.js'

/** The image URLs and content to reveal together. */
export interface BlockingImagesProps {
  /** Absolute URLs or root-relative asset paths to load in parallel. */
  sources: readonly string[]
  /** Content to reveal once all sources are ready on the client. */
  children: ReactNode
}

/**
 * Wait for several images before revealing this content's Suspense
 * boundary. Renders children directly on the server.
 *
 * @featured
 */
export function BlockingImages({ sources, children }: BlockingImagesProps) {
  useImagesReady(sources)
  return <>{children}</>
}
