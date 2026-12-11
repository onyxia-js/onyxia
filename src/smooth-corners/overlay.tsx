import type { GradientConfig, SmoothCornerOptions } from '@lisse/core/path'
import { useId } from 'react'
import { createShadowLayers, type SmoothCornerShadows } from 'onyxia/smooth-corners/shadows.js'

/** A solid, dashed, or dotted stroke that follows the surface outline. */
export interface SmoothCornerBorder {
  /** Visible stroke width in layout pixels. */
  width: number
  /** A CSS color or an SVG gradient configuration. */
  color: string | GradientConfig
  /** Stroke opacity from 0 to 1. Defaults to 1. */
  opacity?: number
  /** Stroke pattern. Defaults to solid. */
  style?: 'solid' | 'dashed' | 'dotted'
}

/** Strokes positioned relative to the clipping boundary. */
export interface SmoothCornerBorders {
  /** A stroke entirely inside the outline. */
  inner?: SmoothCornerBorder
  /** A stroke centered on the outline. */
  middle?: SmoothCornerBorder
  /** A stroke entirely outside the outline. */
  outer?: SmoothCornerBorder
}

function BorderGradient({ id, color }: { id: string; color: GradientConfig }) {
  const stops = color.stops.map(({ color, offset, opacity }, index) => (
    <stop
      key={`${offset}-${index}`}
      offset={offset}
      stopColor={color}
      stopOpacity={opacity}
    />
  ))

  if (color.type === 'radial') {
    return (
      <radialGradient id={id} cx={color.cx} cy={color.cy} r={color.r}>
        {stops}
      </radialGradient>
    )
  }

  const angle = ((color.angle ?? 0) * Math.PI) / 180
  const x = Math.sin(angle) / 2
  const y = Math.cos(angle) / 2

  return (
    <linearGradient id={id} x1={0.5 - x} y1={0.5 + y} x2={0.5 + x} y2={0.5 - y}>
      {stops}
    </linearGradient>
  )
}

const placements = ['outer', 'inner', 'middle'] as const

export function SurfaceOverlay({
  path,
  width,
  height,
  borders,
  shadows,
  corners,
}: {
  path: string
  width: number
  height: number
  borders?: SmoothCornerBorders
  shadows?: SmoothCornerShadows
  corners: SmoothCornerOptions
}) {
  const id = `smooth-corners-${useId()}`
  const strokes = placements.flatMap((placement) => {
    const border = borders?.[placement]

    return border &&
      Number.isFinite(border.width) &&
      border.width > 0 &&
      (border.opacity ?? 1) > 0
      ? [{ placement, border }]
      : []
  })

  const { inner, outer } = createShadowLayers(
    shadows,
    corners,
    path,
    width,
    height,
  )

  if (strokes.length === 0 && inner.length === 0 && outer.length === 0) {
    return null
  }

  const pad =
    Math.ceil(
      Math.max(
        0,
        ...strokes.map(({ border }) => border.width),
        ...inner.map(({ pad }) => pad),
        ...outer.map(({ pad }) => pad),
      ),
    ) + 1

  const origin = -pad
  const svgWidth = width + 2 * pad
  const svgHeight = height + 2 * pad
  const innerId = `${id}-inner`
  const outerId = `${id}-outer`
  const region = { x: origin, y: origin, width: svgWidth, height: svgHeight }

  return (
    <svg
      aria-hidden="true"
      width={svgWidth}
      height={svgHeight}
      viewBox={`${origin} ${origin} ${svgWidth} ${svgHeight}`}
      style={{
        position: 'absolute',
        left: origin,
        top: origin,
        pointerEvents: 'none',
      }}
    >
      <defs>
        <clipPath id={innerId}>
          <path d={path} />
        </clipPath>
        <mask id={outerId} maskUnits="userSpaceOnUse" {...region}>
          <rect {...region} fill="white" />
          <path d={path} fill="black" />
        </mask>
        {inner.map((shadow, index) => (
          <mask
            id={`${id}-inset-${index}`}
            key={`${index}-${shadow.color}`}
            maskUnits="userSpaceOnUse"
            {...region}
          >
            <rect {...region} fill="white" />
            {shadow.path && (
              <path d={shadow.path} transform={shadow.transform} fill="black" />
            )}
          </mask>
        ))}
        {strokes.map(({ placement, border: { color } }) =>
          typeof color === 'string' ? null : (
            <BorderGradient
              key={placement}
              id={`${id}-${placement}-color`}
              color={color}
            />
          ),
        )}
      </defs>
      {/* Clip the drop shadow after blurring so it cannot cover the surface. */}
      {outer.length > 0 && (
        <g style={{ mask: `url(#${outerId})` }}>
          {outer.map((shadow, index) => (
            <path
              key={`${index}-${shadow.color}`}
              d={shadow.path}
              transform={shadow.transform}
              fill={shadow.color}
              fillOpacity={shadow.opacity}
              style={{ filter: shadow.filter }}
            />
          ))}
        </g>
      )}
      {/* Blur the knockout first, then clip the result to the surface. */}
      {inner.length > 0 && (
        <g style={{ clipPath: `url(#${innerId})` }}>
          {inner.map((shadow, index) => (
            <g
              key={`${index}-${shadow.color}`}
              style={{ filter: shadow.filter }}
            >
              <rect
                {...region}
                fill={shadow.color}
                fillOpacity={shadow.opacity}
                style={{ mask: `url(#${id}-inset-${index})` }}
              />
            </g>
          ))}
        </g>
      )}
      {strokes.map(({ placement, border }) => {
        const dash = border.style === 'dashed' ? border.width * 3 : 0
        const gap = border.width * (border.style === 'dotted' ? 3 : 2)
        const patterned = border.style === 'dashed' || border.style === 'dotted'

        return (
          <path
            key={placement}
            d={path}
            fill="none"
            stroke={
              typeof border.color === 'string'
                ? border.color
                : `url(#${id}-${placement}-color)`
            }
            strokeWidth={border.width * (placement === 'middle' ? 1 : 2)}
            strokeOpacity={border.opacity}
            strokeDasharray={patterned ? `${dash} ${gap}` : undefined}
            strokeLinecap={border.style === 'dotted' ? 'round' : undefined}
            strokeLinejoin="round"
            style={{
              clipPath: placement === 'inner' ? `url(#${innerId})` : undefined,
              mask: placement === 'outer' ? `url(#${outerId})` : undefined,
            }}
          />
        )
      })}
    </svg>
  )
}
