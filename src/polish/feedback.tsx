import { Rounded } from 'onyxia/polish/corners.js'
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { One } from 'one'
import type { JSX } from 'one/jsx'
import { useValue, Values } from 'one/values'
import { useMotion } from './motion.js'
import { Swap } from './transitions.js'

type Span = JSX.IntrinsicElements['span']

/** Animate changed digits by place value. Supply a formatted decimal string to preserve trailing zeros. */
export function NumberFlow({
  value,
  style,
}: {
  /** Number or formatted value using a decimal point. */
  value: number | string
  /** Host typography and color. */
  style?: One.CSSProperties
}) {
  const text = String(value)
  const decimal = text.includes('.') ? text.indexOf('.') : text.length

  return (
    <span aria-label={text} style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      <span aria-hidden="true">
        {Array.from(text, (char, i) => (
          <Swap key={i - decimal} value={char} effect="slide">
            {char}
          </Swap>
        ))}
      </span>
    </span>
  )
}

/** Reveal a clipped single line on hover or keyboard focus. */
export function OverflowReveal({
  children,
  style,
}: {
  /** Full text. */
  children: string
  /** Width and typography. */
  style?: One.CSSProperties
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [overflow, set] = useState(false)
  const [hover, over] = useState(false)
  const [focus, focused] = useState(false)
  const open = overflow && (hover || focus)

  useLayoutEffect(() => {
    const node = ref.current

    if (!node || open) {
      return
    }

    const measure = () => set(node.scrollWidth > node.clientWidth)

    measure()

    const observer = new ResizeObserver(measure)

    observer.observe(node)
    return () => observer.disconnect()
  }, [children, open])

  return (
    <span
      ref={ref}
      tabIndex={overflow ? 0 : undefined}
      onFocus={() => focused(true)}
      onBlur={() => focused(false)}
      onPointerEnter={(e) => over(e.pointerType === 'mouse')}
      onPointerLeave={() => over(false)}
      style={{
        display: 'block',
        ...style,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: open ? 'normal' : 'nowrap',
      }}
    >
      {children}
    </span>
  )
}

/** Delay placeholder display to avoid flashing during short loads. */
export function Skeleton({
  loading,
  delay = 150,
  children,
  style,
  placeholder,
}: {
  /** Show content when false. */
  loading: boolean
  /** Milliseconds before showing the placeholder. */
  delay?: number
  /** Loaded content. */
  children: ReactNode
  /** Placeholder dimensions and colors. */
  style?: One.CSSProperties
  /** Custom decorative placeholder. */
  placeholder?: ReactNode
}) {
  const [ready, set] = useState(false)

  useLayoutEffect(() => {
    set(false)
    if (!loading) {
      return
    }

    const timer = setTimeout(() => set(true), delay)

    return () => clearTimeout(timer)
  }, [loading, delay])

  if (!loading) {
    return children
  }

  return (
    <Rounded.div
      cornerRadius={4}
      aria-busy="true"
      style={{
        minHeight: 16,
        borderRadius: 4,
        backgroundColor: 'light-dark(#00000012, #ffffff18)',
        ...style,
        opacity: ready ? 1 : 0,
      }}
    >
      {placeholder}
    </Rounded.div>
  )
}

/** Report elapsed hold progress to a control. The caller owns activation. */
export function useHoldFeedback(duration = 600) {
  const progress = useValue(0)
  const [holding, set] = useState(false)
  const generation = useRef(0)
  function clear() {
    generation.current++
    progress.set(0)
    set(false)
  }

  useLayoutEffect(
    () => () => {
      generation.current++
      progress.stopAnimation()
    },
    [progress],
  )

  function start() {
    const token = ++generation.current

    set(true)
    progress.set(0)
    void progress
      .setSource(
        Values.timing(1, {
          duration: Math.max(1, duration),
          easing: [0, 0, 1, 1],
        }),
      )
      .then((done) => {
        if (done && token === generation.current) {
          set(false)
        }
      })
  }

  const props: Required<
    Pick<
      Span,
      | 'onPointerDown'
      | 'onPointerUp'
      | 'onPointerCancel'
      | 'onPointerLeave'
      | 'onBlur'
      | 'onKeyDown'
      | 'onKeyUp'
    >
  > = {
    onPointerDown(e) {
      if (e.button === 0 && e.isPrimary !== false && !e.defaultPrevented) {
        start()
      }
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    onBlur: clear,
    onKeyDown(e) {
      if (e.key === ' ' && !e.repeat) {
        start()
      }
    },
    onKeyUp(e) {
      if (e.key === ' ') {
        clear()
      }
    },
  } satisfies Span

  return { props, progress, holding }
}

/** Render a hold progress value without changing the child's activation semantics. */
export function HoldFeedback({
  duration,
  children,
}: {
  /** Real hold time in milliseconds independent of animation speed. */
  duration?: number
  /** Receive bindings, holding state and a zero-to-one One value. */
  children: (state: ReturnType<typeof useHoldFeedback>) => ReactNode
}) {
  return children(useHoldFeedback(duration))
}

/** Reveal content when its bounds enter a scroll viewport. */
export function ScrollReveal({
  children,
  root,
  once = true,
}: {
  /** Content to reveal. */
  children: ReactNode
  /** Optional scrolling ancestor. Defaults to the window. */
  root?: RefObject<HTMLElement | null>
  /** Keep visible after the first intersection. */
  once?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, set] = useState(false)
  const { transition, amount, instant } = useMotion()

  useLayoutEffect(() => {
    const node = ref.current

    if (!node || (once && visible)) {
      return
    }

    function measure() {
      const rect = node?.getBoundingClientRect()

      if (!rect) {
        return
      }

      const viewport = root?.current?.getBoundingClientRect()

      set(
        rect.bottom > (viewport?.top ?? 0) &&
          rect.top < (viewport?.bottom ?? window.innerHeight) &&
          rect.right > (viewport?.left ?? 0) &&
          rect.left < (viewport?.right ?? window.innerWidth),
      )
    }

    measure()

    const observer = new ResizeObserver(measure)

    observer.observe(node)
    if (root?.current) {
      observer.observe(root.current)
    }

    document.addEventListener('scroll', measure, true)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      document.removeEventListener('scroll', measure, true)
      window.removeEventListener('resize', measure)
    }
  }, [root, once, visible])

  const show = visible || instant

  return (
    <div ref={ref}>
      <div
        style={{
          opacity: show ? 1 : 0,
          transform: 'translateY(' + (show ? 0 : 8 * amount) + 'px)',
          transition: transition('enter', ['opacity', 'transform']),
        }}
      >
        {children}
      </div>
    </div>
  )
}

/** Clip a pointer-origin ripple inside a decorative container. */
export function Ripple({
  children,
  color = 'currentColor',
}: {
  /** Interactive content. */
  children: ReactNode
  /** Ripple fill. */
  color?: string
}) {
  const [point, set] = useState<{ x: number; y: number; size: number }>()
  const scale = useValue(0),
    opacity = useValue(0)

  const policy = useMotion()

  useLayoutEffect(
    () => () => {
      scale.stopAnimation()
      opacity.stopAnimation()
    },
    [scale, opacity],
  )

  return (
    <div
      style={{ position: 'relative', overflow: 'hidden' }}
      onPointerDown={(e) => {
        if (!policy.amount || e.button > 0 || e.isPrimary === false) {
          return
        }

        const rect = e.currentTarget.getBoundingClientRect()
        const size = 2 * Math.hypot(rect.width, rect.height)

        set({
          x: e.clientX - rect.left - size / 2,
          y: e.clientY - rect.top - size / 2,
          size,
        })

        scale.set(0)
        opacity.set(0.18)

        const timing = {
          duration: policy.duration('emphasis'),
          easing: policy.curve('emphasis'),
        }

        void scale.setSource(Values.timing(policy.amount, timing))
        void opacity.setSource(Values.timing(0, { duration: timing.duration }))
      }}
    >
      {children}
      {point && (
        <div
          aria-hidden="true"
          motion={{ scale, opacity }}
          style={{
            pointerEvents: 'none',
            position: 'absolute',
            left: point.x,
            top: point.y,
            width: point.size,
            height: point.size,
            borderRadius: point.size / 2,
            backgroundColor: color,
          }}
        />
      )}
    </div>
  )
}

/** Apply pointer-relative rotation to a child while hovering with a mouse. */
export function Tilt({
  children,
  degrees = 5,
}: {
  /** Content inside the stable measurement frame. */
  children: ReactNode
  /** Maximum rotation about each axis. */
  degrees?: number
}) {
  const policy = useMotion()
  const pitch = useValue(0)
  const yaw = useValue(0)
  const travel = policy.amount * degrees
  function rotate(x: number, y: number) {
    const duration = policy.duration('hover')
    const timing = { duration, easing: policy.curve('hover') }

    if (!duration) {
      pitch.set(x)
      yaw.set(y)
    } else {
      void pitch.setSource(Values.timing(x, timing))
      void yaw.setSource(Values.timing(y, timing))
    }
  }

  function reset() {
    rotate(0, 0)
  }

  useLayoutEffect(() => {
    pitch.set(0)
    yaw.set(0)
    return () => {
      pitch.stopAnimation()
      yaw.stopAnimation()
    }
  }, [pitch, yaw, travel])

  return (
    <div
      onPointerLeave={reset}
      onPointerCancel={reset}
      onPointerMove={(e) => {
        if (!travel || e.pointerType !== 'mouse') {
          return
        }

        const rect = e.currentTarget.getBoundingClientRect()

        if (rect.height && rect.width) {
          rotate(
            travel * (1 - (2 * (e.clientY - rect.top)) / rect.height),
            travel * ((2 * (e.clientX - rect.left)) / rect.width - 1),
          )
        }
      }}
    >
      <div motion={{ rotateX: pitch, rotateY: yaw }}>{children}</div>
    </div>
  )
}
