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
import { resolveMotion, useMotion } from './motion.js'
import styles from './transitions.module.css'

/** Timing and host props shared by the transition recipes. */
export type TransitionOptions = {
  /** Entrance duration in milliseconds. */
  enter?: number
  /** Exit duration in milliseconds. */
  exit?: number
  /** Entrance delay in milliseconds. */
  delay?: number
  /** CSS timing function for both phases. */
  easing?: string
  /** Skip motion for this interaction. */
  instant?: boolean
  /** Additional host class. */
  className?: string
  /** Additional host styles. */
  style?: One.CSSProperties
}

/** Configure a scaled entrance and exit. */
export type FadeScaleOptions = TransitionOptions & {
  /** Scale at the hidden endpoint. */
  scale?: number
  /** CSS transform origin. */
  origin?: string
}

/** Configure a translated entrance and exit. */
export type SlideOptions = TransitionOptions & {
  /** Side of the visible position from which the element enters. */
  direction?: 'up' | 'down' | 'left' | 'right'
  /** Travel in pixels. */
  distance?: number
}

/** Configure a softened entrance and exit. */
export type BlurOptions = TransitionOptions & {
  /** Blur radius in pixels. */
  radius?: number
}

function milliseconds(value: number | undefined) {
  return value === undefined ? undefined : Math.max(0, value) + 'ms'
}

function bindTransitions(policy = resolveMotion()) {
  function recipe(
    name: string,
    options: TransitionOptions,
    effect?: One.CSSProperties,
  ) {
    const instant = policy.instant || options.instant
    const className = [
      instant ? styles.instant : policy.amount === 0 ? styles.fade : name,
      options.className,
    ]
      .filter(Boolean)
      .join(' ')
    const style: One.CSSProperties = {
      ...options.style,
      ...effect,
      '--polish-enter': milliseconds(policy.duration('enter', options.enter)),
      '--polish-exit': milliseconds(policy.duration('exit', options.exit)),
      '--polish-delay': milliseconds((options.delay ?? 0) / policy.speed),
      '--polish-easing': options.easing ?? policy.easing('enter'),
      '--polish-out': options.easing ?? policy.easing('exit'),
      '--polish-reduced':
        policy.reduced && !instant ? 'opacity, display' : 'none',
    }
    return { className, style }
  }
  return {
    /** Fade without moving. */
    fade(options: TransitionOptions = {}) {
      return recipe(styles.fade, options)
    },
    /** Fade and scale around a configurable origin. */
    fadeScale(options: FadeScaleOptions = {}) {
      return recipe(styles.fadeScale, options, {
        '--polish-scale': 1 + ((options.scale ?? 0.95) - 1) * policy.amount,
        transformOrigin: options.origin ?? options.style?.transformOrigin,
      })
    },
    /** Fade and slide from a configurable direction. */
    slide(options: SlideOptions = {}) {
      const direction = options.direction ?? 'down'
      const distance = Math.max(0, options.distance ?? 8) * policy.amount
      const x =
        direction === 'left' ? -distance : direction === 'right' ? distance : 0
      const y =
        direction === 'up' ? -distance : direction === 'down' ? distance : 0
      return recipe(styles.slide, options, {
        '--polish-slide-x': x + 'px',
        '--polish-slide-y': y + 'px',
      })
    },
    /** Fade and soften the content. */
    blur(options: BlurOptions = {}) {
      return recipe(styles.blur, options, {
        '--polish-blur':
          Math.max(0, options.radius ?? 4) * policy.amount + 'px',
      })
    },
  }
}

/** Pure transition recipes that return props for a keyed One Presence child. */
export const transitions = bindTransitions()

/** Bind the transition recipes to the current motion preferences. */
export function useTransitions(): typeof transitions {
  return bindTransitions(useMotion())
}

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
  style,
  exit,
}: {
  exit?: ReturnType<typeof transitions.fade>
  hidden?: boolean
  ref?: Ref<HTMLSpanElement>
  children: ReactNode
  className?: string
  style?: One.CSSProperties
}) {
  return (
    <span
      ref={ref}
      hidden={hidden}
      inert={hidden}
      aria-hidden={hidden || undefined}
      className={
        styles.layer +
        ' ' +
        (hidden && exit ? exit.className : (className ?? ''))
      }
      style={hidden && exit ? exit.style : style}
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
  enter,
  exit,
  direction,
}: {
  /** Explicit entrance recipe. */
  enter?: ReturnType<typeof transitions.fade>
  /** Explicit exit recipe. */
  exit?: ReturnType<typeof transitions.fade>
  /** Slide origin. */
  direction?: SlideOptions['direction']
  /** Identity of the current content. */
  value: Key | boolean
  /** Current content. */
  children: ReactNode
  /** Coordinated replacement treatment. */
  effect?: 'replace' | 'crossfade' | 'slide' | 'blur' | 'instant'
  /** Optional stable footprint. */
  size?:
    | 'current'
    | 'largest'
    | 'animate'
    | Pick<One.CSSProperties, 'width' | 'height'>
  /** Override both timings in milliseconds. */
  duration?: number
}) {
  const recipes = useTransitions()
  const options = { enter: duration, exit: duration, direction }
  const recipe =
    effect === 'instant'
      ? recipes.fade({ ...options, instant: true })
      : recipes[
          effect === 'replace'
            ? 'fadeScale'
            : effect === 'crossfade'
              ? 'fade'
              : effect
        ](options)
  const host = useRef<HTMLSpanElement>(null)
  const [largest, setLargest] = useState({ minWidth: 0, minHeight: 0 })
  useLayoutEffect(() => {
    const node = host.current
    if (!node || size !== 'largest') return
    function measure() {
      const rect = node?.getBoundingClientRect()
      if (rect)
        setLargest((old) => ({
          minWidth: Math.max(old.minWidth, rect.width),
          minHeight: Math.max(old.minHeight, rect.height),
        }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [size])
  const content = (
    <span
      ref={host}
      className={styles.swap}
      style={
        size === 'largest'
          ? largest
          : typeof size === 'object'
            ? size
            : undefined
      }
    >
      <Presence>
        <Layer
          key={typeof value + ':' + String(value)}
          {...(enter ?? recipe)}
          exit={exit ?? enter ?? recipe}
        >
          {children}
        </Layer>
      </Presence>
    </span>
  )
  return size === 'animate' ? (
    <AutoSize axis="both">{content}</AutoSize>
  ) : (
    content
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
  const recipes = useTransitions()
  const { stagger } = useMotion()
  return Children.toArray(children).map((child, index) => (
    <div
      key={isValidElement(child) ? child.key : index}
      {...recipes.slide({
        delay: Math.min(index * interval, maxDelay, stagger),
      })}
    >
      {child}
    </div>
  ))
}

/** Animate intrinsic dimensions and release sizing and clipping once settled. */
export function AutoSize({
  children,
  axis = 'height',
  duration: requested,
}: {
  /** Intrinsically sized content. */
  children: ReactNode
  /** Dimensions to animate. */
  axis?: 'height' | 'width' | 'both'
  /** Milliseconds per resize. */
  duration?: number
}) {
  const policy = useMotion()
  const duration = policy.duration('reposition', requested)
  const instant = policy.amount === 0
  const easing = policy.curve('reposition')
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
        return value.setSource(Values.timing(to, { duration, easing }))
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
  }, [instant, duration, easing, horizontal, vertical, width, height])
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
