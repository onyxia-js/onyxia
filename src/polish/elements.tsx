import { One } from 'one'
import type { JSX } from 'one/jsx'
import {
  cloneElement,
  isValidElement,
  Fragment,
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'

import { playHaptic, type HapticEffect } from 'onyxia/pulsar/index.js'
import { composeProps } from './compose.js'
import { usePolish } from './preferences.js'
import styles from './transitions.module.css'
import { useMotion } from './motion.js'

type ControlProps = Pick<
  JSX.IntrinsicElements['span'],
  | 'className'
  | 'style'
  | 'onPointerDown'
  | 'onPointerEnter'
  | 'onPointerLeave'
  | 'onPointerMove'
  | 'onPointerCancel'
  | 'onPointerUp'
  | 'onBlur'
> & {
  disabled?: boolean
  'aria-disabled'?: boolean | 'true' | 'false'
}

type Style = NonNullable<ControlProps['style']>

/** Feedback options for a pointer-operated control. */
export type PressOptions = {
  /** Fixed pressed scale instead of size-aware compression. */
  scale?: number
  /** Play a system impact (true means light) or a Pulsar effect on pointer down. */
  haptic?: boolean | 'light' | 'medium' | 'heavy' | HapticEffect
  /** Disable compression or supply an explicit scale. */
  press?: false | { /** Pressed scale. */ scale?: number }
  /** Disable hover or supply an opacity multiplier. */
  hover?: false | { /** Hover opacity. */ opacity?: number }
  /** Suppress interaction feedback. */
  disabled?: boolean
}

/** Bind to an existing control. The host control owns activation. */
export function usePressFeedback(options: PressOptions = {}) {
  const defaults = usePolish().press
  const { haptic, disabled, press, hover: highlight } = { ...defaults, ...options }
  const scale = options.scale ?? (press === false ? undefined : press?.scale) ?? defaults?.scale
  const [pointerType, pointer] = useState<string>()
  const [active, set] = useState<number | null>(null)
  const [over, hover] = useState(false)
  const { amount, transition } = useMotion()
  const pressed = !disabled && active !== null
  const hovered = !disabled && highlight !== false && over
  const reset = () => set(null)

  useLayoutEffect(() => {
    if (disabled) {
      set(null)
      hover(false)
    }
  }, [disabled])

  const transitions = [
    press !== false && amount ? transition('press', ['transform']) : 'none',
    highlight === false && amount ? 'none' : transition('hover', ['opacity']),
  ].filter((t) => t !== 'none')

  const props: Required<Pick<ControlProps, 'onPointerDown' | 'onPointerEnter' | 'style'>> & {
    onPointerMove: NonNullable<ControlProps['onPointerMove']>
    onPointerLeave: () => void
    onPointerUp: () => void
    onPointerCancel: () => void
    onBlur: () => void
  } = {
    onPointerDown(event) {
      if (event.defaultPrevented || disabled || event.isPrimary === false || event.button > 0) {
        return
      }

      pointer(event.pointerType)

      const { width, height } = event.currentTarget.getBoundingClientRect()

      set(press === false ? 1 : (scale ?? 1 - Math.min(0.05, 3 / Math.max(width, height, 1))))
      if (haptic) {
        if (haptic === true || haptic === 'light' || haptic === 'medium' || haptic === 'heavy') {
          One.Haptics.impact(haptic === true ? 'light' : haptic)
        } else {
          // Optional feedback must not interrupt activation if the native bridge rejects.
          void playHaptic(haptic).catch(() => false)
        }
      }
    },
    onPointerEnter(event) {
      pointer(event.pointerType)
      hover(!disabled && (event.pointerType === 'mouse' || event.pointerType === 'pen'))
    },
    onPointerMove(event) {
      if (active === null) {
        return
      }

      const bounds = event.currentTarget.getBoundingClientRect()

      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        reset()
      }
    },
    onPointerLeave() {
      hover(false)
      reset()
    },
    onPointerUp: reset,
    onPointerCancel: reset,
    onBlur: reset,
    style: {
      ...(pressed && amount && press !== false
        ? { transform: 'scale(' + (1 - amount * (1 - (active ?? 1))) + ')' }
        : {}),
      ...(hovered
        ? { opacity: highlight?.opacity ?? 0.9 }
        : pressed && !amount && press !== false
          ? { opacity: 0.85 }
          : {}),
      ...(transitions.length ? { transition: transitions.join(', ') } : {}),
    },
  }

  return { pressed, hovered, pointerType, props }
}

/** Add pointer feedback to one control while preserving its activation and layout. */
export function PressFeedback({
  children,
  className,
  style,
  ...options
}: PressOptions & {
  /** Additional classes forwarded to the child. */
  className?: string
  /** Additional host styles. */
  style?: Style
  /** One control that forwards style and pointer handlers. */
  children: ReactElement<ControlProps>
}) {
  const child = children.props
  const aria = child?.['aria-disabled']
  const { props } = usePressFeedback({
    ...options,
    disabled: options.disabled || child?.disabled || aria === true || aria === 'true',
  })

  if (!isValidElement(children) || children.type === Fragment) {
    throw new Error('PressFeedback requires one control element')
  }

  const merged = composeProps(child, { className, style }, props)
  const opacity = Number(style?.opacity ?? child.style?.opacity ?? 1)

  if (props.style.opacity !== undefined && Number.isFinite(opacity)) {
    merged.style.opacity = opacity * Number(props.style.opacity)
  }

  return cloneElement(children, merged)
}

const depths = {
  flat: 0,
  outlined: 0,
  inset: -1,
  raised: 2,
  floating: 6,
  overlay: 12,
}

type Depth = keyof typeof depths

/** Build a light and dark surface style for custom hosts. */
export function surface(elevation: Depth = 'flat', radius = 12): Style {
  const y = depths[elevation]

  return {
    backgroundColor: 'light-dark(#fff, #222225)',
    borderRadius: radius,
    border: elevation === 'flat' ? 'none' : '1px solid light-dark(#00000017, #ffffff24)',
    boxShadow:
      y < 0
        ? 'inset 0 1px 3px #00000018'
        : y
          ? '0 1px 2px #00000012, 0 ' + y + 'px ' + y * 3 + 'px #0000001f'
          : 'none',
  }
}

/** Visual defaults for a surface. */
export type SurfaceOptions = {
  /** Default radius in pixels. */
  radius?: number
  /** Override the configured renderer’s smoothing from zero to one. */
  smoothing?: number
  /** Preserve the surface fill or allow the parent to show through. */
  material?: 'solid' | 'transparent'
  /** Border treatment. */
  border?: 'subtle' | 'none'
  /** Clip descendants independently of the outer shadow. */
  clip?: boolean
  /** Theme overrides by elevation. */
  elevations?: Partial<Record<Depth, Style>>
}

const InnerRadius = createContext<number | undefined>(undefined)

/** A theme-aware container with optional smooth clipping and nested radii. */
export function Surface({
  children,
  elevation,
  radius,
  border,
  material,
  clip,
  smoothing,
  elevations,
  padding = 0,
  smooth,
  style,
  ...rest
}: JSX.IntrinsicElements['div'] &
  Omit<SurfaceOptions, 'radius'> & {
    /** Depth treatment. */
    elevation?: Depth
    /** Radius in pixels or the available inner radius of the parent. */
    radius?: number | 'concentric'
    /** Uniform inset used to calculate child radii. */
    padding?: number
    /** Override smooth clipping when a corner renderer is provided. */
    smooth?: boolean
  }) {
  const inner = useContext(InnerRadius)
  const { surface: defaults, corners: Renderer } = usePolish()
  const fallback = defaults?.radius ?? 12
  const r = radius === 'concentric' ? (inner ?? fallback) : (radius ?? fallback)
  const depth = elevation ?? 'flat'
  const stroke = border ?? defaults?.border
  const curve = smoothing ?? defaults?.smoothing
  const clipped = clip ?? defaults?.clip
  const useSmooth = Renderer && clipped !== false && (smooth ?? (curve === undefined || curve > 0))
  const appearance: Style = {
    ...surface(depth, r),
    ...defaults?.elevations?.[depth],
    ...elevations?.[depth],
  }

  if ((material ?? defaults?.material) === 'transparent') {
    appearance.backgroundColor = 'transparent'
  }

  if (stroke) {
    appearance.border = stroke === 'none' ? 'none' : '1px solid light-dark(#00000017, #ffffff24)'
  }

  const shared = {
    ...rest,
    style: {
      ...appearance,
      padding,
      ...(clipped ? { overflow: 'hidden' as const } : {}),
      ...style,
    },
  }

  const inset = shared.style.border === 'none' ? 0 : 1
  const content = (
    <InnerRadius.Provider value={Math.max(0, r - padding - inset)}>{children}</InnerRadius.Provider>
  )

  // A clip path cuts off CSS shadows. Cast preset shadows from the smooth outline.
  const y = depths[depth]
  const cast = y > 0 && shared.style.boxShadow === surface(depth, r).boxShadow

  return useSmooth ? (
    <Renderer
      {...shared}
      corners={{ radius: r, smoothing: curve }}
      style={cast ? { ...shared.style, boxShadow: 'none' } : shared.style}
      shadows={
        cast
          ? {
              outer: [
                { color: '#00000012', offsetY: 1, blur: 2 },
                { color: '#0000001f', offsetY: y, blur: y * 3 },
              ],
            }
          : undefined
      }
    >
      {content}
    </Renderer>
  ) : (
    <div {...shared}>{content}</div>
  )
}

/** Return a ring style with a signed offset from the border. */
export function focusRing(
  visible: boolean,
  offset = 3,
  color = 'light-dark(#235fde, #92baff)',
): Style {
  return {
    outline: visible ? '2px solid ' + color : 'none',
    outlineOffset: offset,
  }
}

/** Focus outline preferences. */
export type FocusOptions = {
  /** Signed outline offset. */
  offset?: number
  /** Ring color. */
  color?: string
  /** Stroke width in pixels. */
  width?: number
  /** Override the child's corner radius. */
  radius?: number
  /** Highlight a container when descendants have focus. */
  within?: boolean
}

/** Apply One focus selectors directly to one host or prop-forwarding control. */
export function FocusRing({
  children,
  visible,
  style,
  ...options
}: FocusOptions & {
  /** Single element forwarding className and style. */
  children: ReactElement<{ className?: string; style?: Style }>
  /** Override automatic visibility. */
  visible?: boolean
  /** Additional host styles. */
  style?: Style
}) {
  const { color, width, offset, radius, within } = {
    ...usePolish().focusRing,
    ...options,
  }

  const ring: Style = {
    '--ring-width': (width ?? 2) + 'px',
    '--ring-offset': (offset ?? 3) + 'px',
    '--ring-color': color ?? 'light-dark(#235fde, #92baff)',
    ...(radius === undefined ? {} : { borderRadius: radius }),
    ...style,
  }

  const className =
    visible === undefined
      ? within
        ? styles.within
        : styles.focus
      : visible
        ? styles.visible
        : styles.suppressed

  return cloneElement(children, composeProps(children.props, { className, style: ring }))
}
