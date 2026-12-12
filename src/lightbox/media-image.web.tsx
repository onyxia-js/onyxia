import type { JSX } from 'one/jsx'

type ImageProps = JSX.IntrinsicElements['img'] & {
  srcSet?: string
  sizes?: string
}

/** On web, let the browser choose an appropriately sized image. */
export function MediaImage({ srcSet, sizes, alt, ...props }: ImageProps) {
  return <img {...props} {...{ srcSet, sizes }} alt={alt} />
}
