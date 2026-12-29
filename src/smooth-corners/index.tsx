import { cornerOptionsToBorderRadius } from '@lisse/core'
import { generatePath, type SmoothCornerOptions as LisseCornerOptions } from '@lisse/core/path'

import type { JSX } from 'one/jsx'
import type { CornerConfig } from '@lisse/core/path'
import { useCornerSize, type CornerRenderer } from 'onyxia/polish/corners.js'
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
  const { binding, size } = useCornerSize<HTMLDivElement>(ref)
  const path =
    size && size.width > 0 && size.height > 0
      ? generatePath(size.width, size.height, corners)
      : undefined

  const surface = (
    <div
      {...props}
      ref={binding}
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

/** Curve defaults for rounded primitives. Each primitive supplies its own radius. */
export type SmoothCornerDefaults = Omit<CornerConfig, 'radius'>

function hostPath(defaults: SmoothCornerDefaults): CornerRenderer['path'] {
  return (width, height, radius, topOnly) => {
    const corner = { ...defaults, radius }

    return generatePath(
      width,
      height,
      topOnly ? { topLeft: corner, topRight: corner, bottomLeft: 0, bottomRight: 0 } : corner,
    )
  }
}

/** Generate a clip path using the default curve. */
SmoothCorners.path = hostPath({})

/** Create a renderer for PolishProvider with shared curve settings. */
SmoothCorners.configure = (defaults: SmoothCornerDefaults): CornerRenderer => {
  function Configured({ corners, ...props }: SmoothCornersProps) {
    return (
      <SmoothCorners
        {...props}
        corners={
          'radius' in corners
            ? { ...defaults, ...corners, smoothing: corners.smoothing ?? defaults.smoothing }
            : corners
        }
      />
    )
  }

  Configured.path = hostPath(defaults)
  return Configured
}
