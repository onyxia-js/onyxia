import {
  Children,
  isValidElement,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type Key,
} from 'react'
import type { One } from 'one'
import { useMotion } from './motion.js'

/** Visibility lifecycle including the mounted exit period. */
export type PresenceState = 'absent' | 'entering' | 'present' | 'exiting'
/** Options for mounting and retiring content. */
export type PresenceOptions = {
  /** Desired visibility. */
  visible: boolean
  /** Animate an initially visible child. */
  appear?: boolean
  /** Entrance milliseconds. */
  enterMs?: number
  /** Exit milliseconds. */
  exitMs?: number
  /** Delay the entrance without blocking input. */
  delay?: number
  /** Called only for a completed transition. */
  onComplete?: (visible: boolean) => void
}

/** Keep content mounted through exit and cancel superseded completions. */
export function usePresence({
  visible,
  appear = true,
  enterMs,
  exitMs,
  delay = 0,
  onComplete,
}: PresenceOptions) {
  const { duration } = useMotion()
  const ms = visible ? duration('enter', enterMs) : duration('exit', exitMs)
  const wait = ms && visible ? Math.max(0, delay) : 0
  const [state, set] = useState<PresenceState>(
    visible ? (appear ? 'entering' : 'present') : 'absent',
  )
  const [shown, show] = useState(visible && !appear)
  const complete = useRef(onComplete)
  useLayoutEffect(() => {
    complete.current = onComplete
  })
  const target = visible ? 'present' : 'absent'
  const pending = state !== target
  useLayoutEffect(() => {
    if (!pending) return
    const finish = () => {
      set(target)
      complete.current?.(visible)
    }
    if (!ms) {
      show(visible)
      finish()
      return
    }
    set(visible ? 'entering' : 'exiting')
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    function start() {
      show(visible)
      timer = setTimeout(finish, ms)
    }
    if (visible && !shown) {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          timer = setTimeout(start, wait)
        })
      })
    } else start()
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [pending, visible, target, ms, wait])
  return {
    state: pending
      ? visible
        ? ('entering' as const)
        : ('exiting' as const)
      : state,
    mounted: visible || state !== 'absent',
    shown: visible && shown,
    ms,
  }
}

type Effect = 'fade' | 'fade-scale' | 'slide' | 'blur' | 'instant'
type Anchor = RefObject<HTMLElement | null>
function useOrigin(anchor?: Anchor) {
  const ref = useRef<HTMLDivElement>(null)
  const [origin, set] = useState('center')
  useLayoutEffect(() => {
    const panel = ref.current
    const trigger = anchor?.current
    if (!panel || !trigger) return
    let frame = 0
    function update() {
      const a = trigger?.getBoundingClientRect()
      const b = panel?.getBoundingClientRect()
      if (!a || !b) return
      const project = (x: number, size: number) =>
        Math.min(100, Math.max(0, (100 * x) / (size || 1))) + '%'
      set(
        project(a.left + a.width / 2 - b.left, b.width) +
          ' ' +
          project(a.top + a.height / 2 - b.top, b.height),
      )
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(panel)
    observer.observe(trigger)
    const move = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    document.addEventListener('scroll', move, true)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('scroll', move, true)
    }
  })
  return { ref, origin }
}
/** Animate a subtree while preserving its host across reversals. */
export function Presence({
  children,
  enter = 'fade-scale',
  exit = enter,
  style,
  anchor,
  ...options
}: PresenceOptions & {
  /** Content or lifecycle renderer. */
  children: ReactNode | ((state: PresenceState) => ReactNode)
  /** Entrance treatment. */
  enter?: Effect
  /** Departure treatment. */
  exit?: Effect
  /** Wrapper style overrides. */
  style?: One.CSSProperties
  /** Optional origin element. */
  anchor?: Anchor
}) {
  const { transition, amount } = useMotion()
  const effect = options.visible ? enter : exit
  const { state, mounted, shown, ms } = usePresence({
    ...options,
    ...(effect === 'instant' ? { enterMs: 0, exitMs: 0 } : {}),
  })
  const { ref, origin } = useOrigin(anchor)
  if (!mounted) return null
  const hidden = !options.visible || (!shown && ms > 0)
  const distance = hidden ? amount : 0
  return (
    <div
      ref={ref}
      aria-hidden={!options.visible || undefined}
      inert={!options.visible}
      style={{
        opacity: hidden ? 0 : 1,
        transformOrigin: origin,
        transform:
          effect === 'fade-scale'
            ? 'scale(' + (1 - 0.05 * distance) + ')'
            : effect === 'slide'
              ? 'translateY(' + 8 * distance + 'px)'
              : undefined,
        filter: effect === 'blur' ? 'blur(' + 4 * distance + 'px)' : undefined,
        transition: transition(
          options.visible ? 'enter' : 'exit',
          effect === 'blur' ? ['opacity', 'filter'] : ['opacity', 'transform'],
          ms,
        ),
        ...style,
        ...(!options.visible ? { pointerEvents: 'none' } : {}),
      }}
    >
      {typeof children === 'function' ? children(state) : children}
    </div>
  )
}
/** Scale from the projected trigger center after the caller positions the panel. */
export function AnchoredTransition({
  anchor,
  visible = true,
  ...props
}: Omit<Parameters<typeof Presence>[0], 'visible'> & {
  /** Trigger to project onto the panel. */
  anchor: Anchor
  /** Keep mounted while closing. */
  visible?: boolean
}) {
  return <Presence {...props} visible={visible} anchor={anchor} />
}

/** Swap keyed content, keeping only the latest outgoing layer during rapid changes. */
export function StateTransition({
  value,
  children,
  preset = 'replace',
  duration = 150,
  size,
}: {
  /** Optional fixed footprint for icon and label replacements. */
  size?: Pick<One.CSSProperties, 'width' | 'height'>
  /** Identity of the current content. */
  value: Key
  /** Current content. */
  children: ReactNode
  /** Replacement treatment. */
  preset?: 'replace' | 'crossfade' | 'slide' | 'blur' | 'instant' | undefined
  /** Transition milliseconds. */
  duration?: number
}) {
  const [current, setCurrent] = useState(value)
  const last = useRef(children)
  const [previous, setPrevious] = useState<{ key: Key; node: ReactNode }>()
  useLayoutEffect(() => {
    if (current !== value) {
      setPrevious({ key: current, node: last.current })
      setCurrent(value)
    }
    last.current = children
  }, [current, value, children])
  const effect =
    preset === 'replace'
      ? 'fade-scale'
      : preset === 'crossfade'
        ? 'fade'
        : preset
  const layer = (key: Key, node: ReactNode, visible: boolean) => (
    <Presence
      key={key}
      visible={visible}
      enter={effect}
      enterMs={duration}
      exitMs={duration}
      onComplete={(open) => {
        if (!open) setPrevious((old) => (old?.key === key ? undefined : old))
      }}
      style={
        visible
          ? {}
          : {
              position: 'absolute',
              left: 0,
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }
      }
    >
      {node}
    </Presence>
  )
  return (
    <div
      style={{
        position: 'relative',
        ...size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {previous && layer(previous.key, previous.node, false)}
      {layer(current, current === value ? children : last.current, true)}
    </div>
  )
}

/** Reveal keyed children once each with bounded entrance delays. */
export function Stagger({
  children,
  interval = 40,
  maxDelay = 180,
}: {
  /** Stable keys preserve existing entrances. */
  children: ReactNode
  /** Milliseconds between entrances. */
  interval?: number
  /** Maximum wait per item. */
  maxDelay?: number
}) {
  return Children.toArray(children).map((child, index) => (
    <Presence
      key={isValidElement(child) ? child.key : index}
      visible
      enter="slide"
      delay={Math.min(index * interval, maxDelay)}
    >
      {child}
    </Presence>
  ))
}

/** Observe intrinsic content and animate the selected wrapper dimensions. */
export function ResizeTransition({
  children,
  axis = 'height',
  duration = 200,
}: {
  /** Intrinsically sized content. */
  children: ReactNode
  /** Dimensions to interpolate. */
  axis?: 'height' | 'width' | 'both'
  /** Milliseconds per resize. */
  duration?: number
}) {
  const { transition, instant } = useMotion()
  const ref = useRef<HTMLDivElement>(null)
  const [size, set] = useState<{ width: number; height: number }>()
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    function measure() {
      const rect = node?.getBoundingClientRect()
      if (rect)
        set((old) =>
          old?.width === rect.width && old.height === rect.height
            ? old
            : { width: rect.width, height: rect.height },
        )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      style={{
        overflow: 'hidden',
        width: instant || axis === 'height' ? undefined : size?.width,
        height: instant || axis === 'width' ? undefined : size?.height,
        transition: transition('reposition', ['width', 'height'], duration),
      }}
    >
      <div
        ref={ref}
        style={
          axis === 'height'
            ? { display: 'flex', flexDirection: 'column' }
            : { width: 'max-content' }
        }
      >
        {children}
      </div>
    </div>
  )
}
