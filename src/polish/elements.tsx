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
import { SmoothCorners } from 'onyxia/smooth-corners/index.js'
import { useKeyboardInput, useMotion } from './motion.js'

type ControlProps = Pick<
  JSX.IntrinsicElements['span'],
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
  /** Request light system feedback on press. */
  haptic?: boolean
  /** Suppress interaction feedback. */
  disabled?: boolean
}
/** Bind to an existing control. The host control owns activation. */
export function usePressFeedback({
  scale,
  haptic,
  disabled,
}: PressOptions = {}) {
  const [active, set] = useState<number | null>(null)
  const [over, hover] = useState(false)
  const { amount, transition } = useMotion()
  const pressed = !disabled && active !== null
  const hovered = !disabled && over
  const reset = () => set(null)
  useLayoutEffect(() => {
    if (disabled) {
      set(null)
      hover(false)
    }
  }, [disabled])
  const props: Required<
    Pick<ControlProps, 'onPointerDown' | 'onPointerEnter' | 'style'>
  > & {
    onPointerMove: NonNullable<ControlProps['onPointerMove']>
    onPointerLeave: () => void
    onPointerUp: () => void
    onPointerCancel: () => void
    onBlur: () => void
  } = {
    onPointerDown(event) {
      if (disabled || event.isPrimary === false || event.button > 0) return
      const { width, height } = event.currentTarget.getBoundingClientRect()
      set(scale ?? 1 - Math.min(0.05, 3 / Math.max(width, height, 1)))
      if (haptic) One.Haptics.impact('light')
    },
    onPointerEnter(event) {
      hover(
        !disabled &&
          (event.pointerType === 'mouse' || event.pointerType === 'pen'),
      )
    },
    onPointerMove(event) {
      if (active === null) return
      const bounds = event.currentTarget.getBoundingClientRect()
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      )
        reset()
    },
    onPointerLeave() {
      hover(false)
      reset()
    },
    onPointerUp: reset,
    onPointerCancel: reset,
    onBlur: reset,
    style: {
      transform:
        'scale(' + (pressed ? 1 - amount * (1 - (active ?? 1)) : 1) + ')',
      opacity: hovered ? 0.9 : 1,
      transition:
        amount === 0
          ? 'none'
          : transition('press', ['transform']) +
            ', ' +
            transition('hover', ['opacity']),
    },
  }
  return { pressed, hovered, props }
}

/** Add pointer feedback to a single control without changing its activation or layout. */
export function PressFeedback({
  children,
  scale,
  haptic,
  disabled,
}: PressOptions & {
  /** One control that accepts style and pointer event props. */
  children: ReactElement<ControlProps>
}) {
  if (!isValidElement(children) || children.type === Fragment)
    throw new Error('PressFeedback requires one control element')
  const child = children.props
  const ariaDisabled = child['aria-disabled']
  const { props, pressed, hovered } = usePressFeedback({
    scale,
    haptic,
    disabled:
      disabled ||
      child.disabled ||
      ariaDisabled === true ||
      ariaDisabled === 'true',
  })
  const style = child.style
  const transform = style?.transform
  const transition = style?.transition
  const opacity = Number(style?.opacity ?? 1)
  return cloneElement(children, {
    style: {
      ...style,
      transform: pressed
        ? [transform === 'none' ? undefined : transform, props.style.transform]
            .filter(Boolean)
            .join(' ')
        : transform,
      opacity:
        hovered && Number.isFinite(opacity) ? opacity * 0.9 : style?.opacity,
      transition:
        transition && transition !== 'none' && props.style.transition !== 'none'
          ? transition + ', ' + props.style.transition
          : props.style.transition,
    },
    onPointerDown(e) {
      child.onPointerDown?.(e)
      if (!e.defaultPrevented) props.onPointerDown(e)
    },
    onPointerMove(e) {
      props.onPointerMove(e)
      child.onPointerMove?.(e)
    },
    onPointerUp(e) {
      props.onPointerUp()
      child.onPointerUp?.(e)
    },
    onPointerCancel(e) {
      props.onPointerCancel()
      child.onPointerCancel?.(e)
    },
    onPointerEnter(e) {
      props.onPointerEnter(e)
      child.onPointerEnter?.(e)
    },
    onPointerLeave(e) {
      props.onPointerLeave()
      child.onPointerLeave?.(e)
    },
    onBlur(e) {
      props.onBlur()
      child.onBlur?.(e)
    },
  })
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
    border:
      elevation === 'flat'
        ? 'none'
        : '1px solid light-dark(#00000017, #ffffff24)',
    boxShadow:
      y < 0
        ? 'inset 0 1px 3px #00000018'
        : y
          ? '0 1px 2px #00000012, 0 ' + y + 'px ' + y * 3 + 'px #0000001f'
          : 'none',
  }
}
const InnerRadius = createContext(12)
/** A theme-aware container with optional smooth clipping and nested radii. */
export function Surface({
  children,
  elevation,
  radius = 12,
  padding = 0,
  smooth,
  style,
  ...rest
}: JSX.IntrinsicElements['div'] & {
  /** Depth treatment. */
  elevation?: Depth
  /** Radius in pixels or the available inner radius of the parent. */
  radius?: number | 'concentric'
  /** Uniform inset used to calculate child radii. */
  padding?: number
  /** Enable smooth corner clipping. */
  smooth?: boolean
}) {
  const inner = useContext(InnerRadius)
  const r = radius === 'concentric' ? inner : radius
  const shared = {
    ...rest,
    style: { ...surface(elevation, r), padding, ...style },
  }
  const content = (
    <InnerRadius.Provider
      value={Math.max(
        0,
        r - padding - (elevation && elevation !== 'flat' ? 1 : 0),
      )}
    >
      {children}
    </InnerRadius.Provider>
  )
  return smooth ? (
    <SmoothCorners {...shared} corners={{ radius: r, smoothing: 0.6 }}>
      {content}
    </SmoothCorners>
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
/** Highlight a control or composite when keyboard focus enters it. */
export function FocusRing({
  children,
  offset,
  color,
  radius = 8,
  visible,
  style,
}: {
  /** Focusable descendants. */
  children: ReactNode
  /** Negative values inset the ring. */
  offset?: number
  /** Ring stroke. */
  color?: string
  /** Corner radius. */
  radius?: number
  /** Override automatic keyboard visibility. */
  visible?: boolean
  /** Wrapper overrides. */
  style?: Style
}) {
  const [focused, set] = useState(false)
  const keyboard = useKeyboardInput()
  return (
    <div
      onFocus={() => set(true)}
      onBlur={() => set(false)}
      style={{
        display: 'inline-flex',
        borderRadius: radius,
        ...focusRing(visible ?? (focused && keyboard), offset, color),
        ...style,
      }}
    >
      {children}
    </div>
  )
}
