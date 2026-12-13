import type { JSX } from 'one/jsx'
import type { ReactNode } from 'react'
import { useImagesReady } from 'onyxia/suspense/image-loads.js'

/** Attributes for content with a decorative background image. */
export interface BlockingBackgroundImageProps extends Pick<
  JSX.IntrinsicElements['div'],
  'className' | 'style'
> {
  /** Absolute URL or root-relative path of the decorative image. */
  src: string
  /** Content displayed over the image. */
  children?: ReactNode
}

/**
 * Reveal a decorative CSS background and its children together. The
 * image covers the container by default. Set backgroundSize and
 * backgroundPosition in style to change the crop.
 */
export function BlockingBackgroundImage({
  src,
  children,
  style,
  className,
}: BlockingBackgroundImageProps) {
  useImagesReady([src])

  // Escape CSS string delimiters and line breaks without changing the URL.
  const url = src.replace(
    /["\\\n\r\f]/g,
    (character) => `\\${character.charCodeAt(0).toString(16)} `,
  )

  return (
    <div
      className={className}
      style={{
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        ...style,
        backgroundImage: `url("${url}")`,
      }}
    >
      {children}
    </div>
  )
}
