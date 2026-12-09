import {
  type CornerConfig,
  generatePath,
  type SmoothCornerOptions,
} from '@lisse/core/path'

/** A shadow cast by the smooth outline. All distances are in layout pixels. */
export interface SmoothCornerShadow {
  /** Shadow color. */
  color: string
  /** Horizontal offset. Positive values move the shadow right. Defaults to 0. */
  offsetX?: number
  /** Vertical offset. Positive values move the shadow down. Defaults to 0. */
  offsetY?: number
  /** Gaussian blur radius. Defaults to 0. */
  blur?: number
  /** How much to expand the shadow. Negative values shrink it. Defaults to 0. */
  spread?: number
  /** Shadow opacity from 0 to 1. Defaults to 1. */
  opacity?: number
}

/** Shadows inside and outside the clipping boundary. */
export interface SmoothCornerShadows {
  /** Inset shadows. The first shadow in an array appears on top. */
  inner?: SmoothCornerShadow | readonly SmoothCornerShadow[]
  /** Drop shadows. The first shadow in an array appears on top. */
  outer?: SmoothCornerShadow | readonly SmoothCornerShadow[]
}

function offsetCorners(
  corners: SmoothCornerOptions,
  spread: number,
): SmoothCornerOptions {
  if ('radius' in corners) {
    return { ...corners, radius: Math.max(0, corners.radius + spread) }
  }

  function offset(corner?: number | CornerConfig) {
    if (typeof corner === 'number') {
      return Math.max(0, corner + spread)
    }

    return corner && { ...corner, radius: Math.max(0, corner.radius + spread) }
  }

  return {
    topLeft: offset(corners.topLeft),
    topRight: offset(corners.topRight),
    bottomRight: offset(corners.bottomRight),
    bottomLeft: offset(corners.bottomLeft),
  }
}

function resolveShadows(
  shadows: SmoothCornerShadows['inner'],
  spreadDirection: 1 | -1,
  corners: SmoothCornerOptions,
  path: string,
  width: number,
  height: number,
) {
  const list = shadows ? [shadows].flat() : []

  return list
    .flatMap(
      ({
        color,
        offsetX = 0,
        offsetY = 0,
        blur = 0,
        spread = 0,
        opacity = 1,
      }) => {
        if (
          opacity <= 0 ||
          ![offsetX, offsetY, blur, spread].every(Number.isFinite)
        ) {
          return []
        }

        const outset = spread * spreadDirection
        const shadowWidth = width + 2 * outset
        const shadowHeight = height + 2 * outset
        const shadowPath =
          shadowWidth <= 0 || shadowHeight <= 0
            ? undefined
            : outset === 0
              ? path
              : generatePath(
                  shadowWidth,
                  shadowHeight,
                  offsetCorners(corners, outset),
                )

        if (!shadowPath && spreadDirection > 0) {
          return []
        }

        return [
          {
            color,
            opacity,
            path: shadowPath,
            transform: `translate(${offsetX - outset} ${offsetY - outset})`,
            filter: blur > 0 ? `blur(${blur}px)` : undefined,
            pad:
              Math.max(Math.abs(offsetX), Math.abs(offsetY)) +
              Math.abs(spread) +
              3 * Math.max(0, blur),
          },
        ]
      },
    )
    .reverse()
}

export function createShadowLayers(
  shadows: SmoothCornerShadows | undefined,
  corners: SmoothCornerOptions,
  path: string,
  width: number,
  height: number,
) {
  return {
    inner: resolveShadows(shadows?.inner, -1, corners, path, width, height),
    outer: resolveShadows(shadows?.outer, 1, corners, path, width, height),
  }
}
