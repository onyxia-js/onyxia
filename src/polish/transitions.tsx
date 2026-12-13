import type { One } from 'one'
import { Presence } from 'one/ui'
import { useValue, Values } from 'one/values'
import {
  Children,
  isValidElement,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type Key,
  type Ref,
} from 'react'
import { motion, useMotion } from './motion.js'
import styles from './transitions.module.css'

/** CSS Module classes for keyed children of One's Presence. */
export const transitions = {
  /** Fade without moving. */
  fade: styles.fade,
  /** Scale gently around the element's transform origin. */
  fadeScale: styles.fadeScale,
  /** Fade with vertical travel. */
  slide: styles.slide,
  /** Soften the content during replacement. */
  blur: styles.blur,
} as const

type Anchor = RefObject<HTMLElement | null>

/** Project the trigger center onto the nearest point inside a positioned panel. */
export function useAnchorOrigin(anchor: Anchor, panel: Anchor) {
  const [origin, set] = useState('center')
  // A conditional panel can mount without either ref object changing.
  useLayoutEffect(() => {
    const trigger = anchor.current
    const node = panel.current
    if (!trigger || !node) return
    function update() {
      const a = trigger?.getBoundingClientRect()
      const b = node?.getBoundingClientRect()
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
    observer.observe(node)
    observer.observe(trigger)
    document.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  })
  return origin
}

// Presence supplies hidden to departing children. Remove them from navigation
// immediately, even while their pixels are still visible.
function Layer({
  hidden,
  ref,
  children,
  className,
}: {
  hidden?: boolean
  ref?: Ref<HTMLSpanElement>
  children: ReactNode
  className: string
}) {
  return (
    <span
      ref={ref}
      hidden={hidden}
      inert={hidden}
      aria-hidden={hidden || undefined}
      className={styles.layer + ' ' + className}
    >
      {children}
    </span>
  )
}

/** Overlap keyed replacements while One owns exit completion and reversal. */
export function Swap({
  value,
  children,
  effect = 'replace',
  size,
  duration,
}: {
  /** Identity of the current content. */
  value: Key | boolean
  /** Current content. */
  children: ReactNode
  /** Coordinated replacement treatment. */
  effect?: 'replace' | 'crossfade' | 'slide' | 'blur' | 'instant'
  /** Optional stable footprint. */
  size?: Pick<One.CSSProperties, 'width' | 'height'>
  /** Override both timings in milliseconds. */
  duration?: number
}) {
  const { instant, amount } = useMotion()
  const recipe =
    effect === 'replace'
      ? transitions.fadeScale
      : effect === 'crossfade'
        ? transitions.fade
        : effect === 'instant'
          ? ''
          : transitions[effect]
  const timing =
    duration === undefined ? undefined : Math.max(0, duration) + 'ms'
  return (
    <span
      className={styles.swap + (instant ? ' ' + styles.instant : '')}
      style={{
        ...size,
        '--polish-enter': timing,
        '--polish-exit': timing,
        '--polish-scale': String(1 - 0.05 * amount),
        '--polish-slide': 8 * amount + 'px',
        '--polish-blur': 4 * amount + 'px',
      }}
    >
      <Presence>
        <Layer key={typeof value + ':' + String(value)} className={recipe}>
          {children}
        </Layer>
      </Presence>
    </span>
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
  const { instant, amount } = useMotion()
  return Children.toArray(children).map((child, index) => (
    <div
      key={isValidElement(child) ? child.key : index}
      className={instant ? undefined : transitions.slide}
      style={{
        transitionDelay:
          Math.max(0, Math.min(index * interval, maxDelay)) + 'ms',
        '--polish-slide': 8 * amount + 'px',
      }}
    >
      {child}
    </div>
  ))
}

/** Animate intrinsic dimensions and release sizing and clipping once settled. */
export function AutoSize({
  children,
  axis = 'height',
  duration = motion.reposition.duration,
}: {
  /** Intrinsically sized content. */
  children: ReactNode
  /** Dimensions to animate. */
  axis?: 'height' | 'width' | 'both'
  /** Milliseconds per resize. */
  duration?: number
}) {
  const { instant } = useMotion()
  const ref = useRef<HTMLDivElement>(null)
  const width = useValue(0)
  const height = useValue(0)
  const [moving, setMoving] = useState(false)
  const horizontal = axis !== 'height'
  const vertical = axis !== 'width'
  useLayoutEffect(() => {
    const node = ref.current
    setMoving(false)
    if (!node || instant || duration <= 0) return
    let generation = 0
    let previous = node.getBoundingClientRect()
    width.set(previous.width)
    height.set(previous.height)
    const observer = new ResizeObserver(() => {
      const next = node.getBoundingClientRect()
      if (
        (!horizontal || next.width === previous.width) &&
        (!vertical || next.height === previous.height)
      )
        return
      previous = next
      const token = ++generation
      setMoving(true)
      const animate = (value: typeof width, to: number) => {
        // Retarget from the current sample, including during a reversal.
        value.stopAnimation()
        return value.setSource(
          Values.timing(to, { duration, easing: [0.65, 0, 0.35, 1] }),
        )
      }
      const pending = []
      if (horizontal) pending.push(animate(width, next.width))
      if (vertical) pending.push(animate(height, next.height))
      void Promise.all(pending).then(() => {
        if (token === generation) setMoving(false)
      })
    })
    observer.observe(node)
    return () => {
      generation++
      observer.disconnect()
      width.stopAnimation()
      height.stopAnimation()
    }
  }, [instant, duration, horizontal, vertical, width, height])
  return (
    <div
      style={{
        display: horizontal ? 'inline-flex' : 'flex',
        flexDirection: 'column',
        overflow: moving ? 'hidden' : undefined,
      }}
      motion={
        moving
          ? horizontal
            ? vertical
              ? { width, height }
              : { width }
            : { height }
          : undefined
      }
    >
      <div
        ref={ref}
        style={{
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
          width: horizontal ? 'max-content' : undefined,
        }}
      >
        {children}
      </div>
    </div>
  )
}
