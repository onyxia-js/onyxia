import { cornerOptionsToBorderRadius } from '@lisse/core'
import {
  generatePath,
  type SmoothCornerOptions as LisseCornerOptions,
} from '@lisse/core/path'

import type { JSX } from 'one/jsx'
import { useCallback, useEffect, useState } from 'react'
import { type SmoothCornerBorders, SurfaceOverlay } from 'onyxia/smooth-corners/overlay.js'
import type { SmoothCornerShadows } from 'onyxia/smooth-corners/shadows.js'

export type { SmoothCornerBorder, SmoothCornerBorders } from 'onyxia/smooth-corners/overlay.js'
export type { SmoothCornerShadow, SmoothCornerShadows } from 'onyxia/smooth-corners/shadows.js'

/** Options for configuring all four corners together or each corner individually. */
export type SmoothCornerOptions = LisseCornerOptions

/** Props for the clipped div. Its ref receives the measured element. */
export type SmoothCornersProps = JSX.IntrinsicElements['div'] & {
  /** The corner geometry to apply to the clipped div. */
  corners: SmoothCornerOptions
  /** Draw strokes along the smooth outline. */
  borders?: SmoothCornerBorders
  /** Cast shadows along the smooth outline. */
  shadows?: SmoothCornerShadows
  /** Style the outer frame when using borders or shadows. Put layout styles such as margins here. */
  frameStyle?: One.CSSProperties
}

/**
 * A div that clips its background and children to smooth corners as it resizes.
 *
 * @remarks
 * The component uses a rounded border and hidden overflow until it has a
 * positive measured size. It then applies a Lisse clip path and restores the
 * caller's overflow style. The component controls `borderRadius` and `clipPath`.
 * Passing borders or shadows mounts a frame around the clipped div. Keep
 * either options object defined to update effects without remounting content.
 * Keep focus indicators and other content that must stay visible inside the
 * clipped area.
 *
 * @featured
 */
export function SmoothCorners({
  corners,
  borders,
  shadows,
  frameStyle,
  ref,
  style,
  ...props
}: SmoothCornersProps) {
  const [element, setMeasuredElement] = useState<HTMLDivElement | null>(null)
  const [measurement, setMeasurement] = useState<{
    element: HTMLDivElement
    width: number
    height: number
  }>()

  const setElement = useCallback(
    (element: HTMLDivElement | null) => {
      setMeasuredElement(element)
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
    if (!element || typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.borderBoxSize?.[0]

      if (!box) {
        return
      }

      const { inlineSize: width, blockSize: height } = box

      setMeasurement((previous) =>
        previous?.element === element &&
        previous.width === width &&
        previous.height === height
          ? previous
          : { element, width, height },
      )
    })

    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  }, [element])

  const size = measurement?.element === element ? measurement : undefined
  const path =
    size && size.width > 0 && size.height > 0
      ? generatePath(size.width, size.height, corners)
      : undefined

  const surface = (
    <div
      {...props}
      ref={setElement}
      style={{
        ...style,
        borderRadius: path ? undefined : cornerOptionsToBorderRadius(corners),
        overflow: path ? style?.overflow : 'hidden',
        clipPath: path ? `path("${path}")` : undefined,
      }}
    />
  )

  if (!borders && !shadows) {
    return surface
  }

  return (
    <div style={{ position: 'relative', ...frameStyle }}>
      {surface}
      {path && size && (
        <SurfaceOverlay
          path={path}
          width={size.width}
          height={size.height}
          borders={borders}
          shadows={shadows}
          corners={corners}
        />
      )}
    </div>
  )
}
