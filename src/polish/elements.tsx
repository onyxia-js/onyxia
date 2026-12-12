import { button } from '@ui-sdk/core/button'
import { One } from 'one'
import type { JSX } from 'one/jsx'
import {
  cloneElement,
  isValidElement,
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import { createParts } from 'onyxia/ui-sdk/index.js'
import { SmoothCorners } from 'onyxia/smooth-corners/index.js'
import { useKeyboardInput, useMotion } from './motion.js'

const Button = createParts(button, { root: 'button' })
type ButtonProps = JSX.IntrinsicElements['button']
type Style = NonNullable<ButtonProps['style']>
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
    Pick<ButtonProps, 'onPointerDown' | 'onPointerEnter' | 'style'>
  > & {
    onPointerMove: NonNullable<ButtonProps['onPointerMove']>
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
      hover(event.pointerType === 'mouse' || event.pointerType === 'pen')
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

/** A UI SDK button with pointer feedback and native keyboard activation. */
export function Pressable({
  asChild,
  children,
  scale,
  haptic,
  disabled,
  style,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerEnter,
  onPointerLeave,
  onBlur,
  ...rest
}: PressOptions &
  ButtonProps & {
    /** Compose onto one existing button that forwards its props and ref. */
    asChild?: boolean
  }) {
  const { props } = usePressFeedback({ scale, haptic, disabled })
  if (asChild && !isValidElement(children))
    throw new Error('Pressable asChild requires one button element')
  return (
    <Button.Root
      {...rest}
      render={asChild && isValidElement(children) ? children : undefined}
      {...(asChild ? {} : { children })}
      disabled={disabled}
      style={{ ...props.style, ...style }}
      onPointerDown={(e) => {
        onPointerDown?.(e)
        if (!e.defaultPrevented) props.onPointerDown(e)
      }}
      onPointerMove={(e) => {
        props.onPointerMove(e)
        onPointerMove?.(e)
      }}
      onPointerUp={(e) => {
        props.onPointerUp()
        onPointerUp?.(e)
      }}
      onPointerCancel={(e) => {
        props.onPointerCancel()
        onPointerCancel?.(e)
      }}
      onPointerEnter={(e) => {
        props.onPointerEnter(e)
        onPointerEnter?.(e)
      }}
      onPointerLeave={(e) => {
        props.onPointerLeave()
        onPointerLeave?.(e)
      }}
      onBlur={(e) => {
        props.onBlur()
        onBlur?.(e)
      }}
    />
  )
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

/** Size the actual control. Expansion uses negative margins based on its visual size. */
export function HitArea({
  children,
  minSize = 44,
  strategy = 'reserve',
  size = 24,
  insets,
}: {
  /** Single control forwarding style to its interactive root. */
  children: ReactElement<{ style?: Style }>
  /** Minimum target width and height. */
  minSize?: number
  /** Reserve layout space or compensate for extra padding with negative margins. */
  strategy?: 'reserve' | 'expand'
  /** Original square content size in pixels. */
  size?: number
  /** Override individual padding amounts in top, right, bottom, left order. */
  insets?: readonly [number, number, number, number]
}) {
  const gap = Math.max(0, (minSize - size) / 2)
  const [top, right, bottom, left] = insets ?? [gap, gap, gap, gap]
  const factor = strategy === 'expand' ? -1 : 0
  return cloneElement(children, {
    style: {
      ...children.props.style,
      boxSizing: 'border-box',
      minWidth: minSize,
      minHeight: minSize,
      paddingTop: top,
      paddingRight: right,
      paddingBottom: bottom,
      paddingLeft: left,
      marginTop: factor * top,
      marginRight: factor * right,
      marginBottom: factor * bottom,
      marginLeft: factor * left,
    },
  })
}
