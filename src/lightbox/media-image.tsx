import type { JSX } from 'one/jsx'

type ImageProps = JSX.IntrinsicElements['img'] & {
  srcSet?: string
  sizes?: string
}

/** On native, a single source is used for each image. */
export function MediaImage({
  srcSet: _srcSet,
  sizes: _sizes,
  alt,
  ...props
}: ImageProps) {
  return <img {...props} alt={alt} />
}
