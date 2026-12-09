import { cornerOptionsToBorderRadius } from '@lisse/core'
import {
  generateClipPath,
  type SmoothCornerOptions as LisseCornerOptions,
} from '@lisse/core/path'

import type { JSX } from 'one/jsx'
import { useCallback, useEffect, useRef, useState } from 'react'

/** Options for configuring all four corners together or each corner individually. */
export type SmoothCornerOptions = LisseCornerOptions

/** Props for the wrapper div. The `ref` prop receives the same div used for measurement. */
export type SmoothCornersProps = JSX.IntrinsicElements['div'] & {
  /** The corner geometry to apply to the wrapper div. */
  corners: SmoothCornerOptions
}

/**
 * A div that clips its background and children to smooth corners as it resizes.
 *
 * @remarks
 * The component uses a rounded border and hidden overflow until it has a
 * positive measured size. It then applies a Lisse clip path and restores the
 * caller's overflow style. The component controls `borderRadius` and `clipPath`.
 * Keep focus indicators and other content that must stay visible inside the
 * clipped area.
 */
export function SmoothCorners({
  corners,
  ref,
  style,
  ...props
}: SmoothCornersProps) {
  const elementRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; height: number }>()
  const setElement = useCallback(
    (element: HTMLDivElement | null) => {
      elementRef.current = element
      if (typeof ref === 'function') {
        return ref(element)
      }

      if (ref) {
        ref.current = element
      }
    },
    [ref],
  )

  useEffect(() => {
    const element = elementRef.current

    if (!element || typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.borderBoxSize?.[0]

      if (!box) {
        return
      }

      const { inlineSize: width, blockSize: height } = box

      setSize((previous) =>
        previous?.width === width && previous.height === height
          ? previous
          : { width, height },
      )
    })

    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  }, [])

  const clipPath =
    size && size.width > 0 && size.height > 0
      ? generateClipPath(size.width, size.height, corners)
      : undefined

  return (
    <div
      {...props}
      ref={setElement}
      style={{
        ...style,
        borderRadius: clipPath
          ? undefined
          : cornerOptionsToBorderRadius(corners),
        overflow: clipPath ? style?.overflow : 'hidden',
        clipPath,
      }}
    />
  )
}
