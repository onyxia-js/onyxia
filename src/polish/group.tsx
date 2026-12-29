import { Rounded } from 'onyxia/polish/corners.js'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type Key,
  type ReactNode,
} from 'react'

import type { One } from 'one'
import { useValue, Values } from 'one/values'
import { usePolish } from './preferences.js'
import { useMotion } from './motion.js'

type Group = {
  active: Key | null
  instant: boolean
  enter: (id: Key, immediate?: boolean) => void
  leave: (id: Key) => void
}

const Delay = createContext<Group | null>(null)

/** Share first-open delay and a warm period across sibling previews. */
export function DelayedGroup({
  delay: initial,
  cooldown: grace,
  children,
}: {
  /** Initial wait in milliseconds. */
  delay?: number
  /** Grace period after closing in milliseconds. */
  cooldown?: number
  /** Consumers sharing a single active key. */
  children: ReactNode
}) {
  const defaults = usePolish().delayedGroup
  const delay = initial ?? defaults?.delay ?? 500
  const cooldown = grace ?? defaults?.cooldown ?? 300
  const [selection, select] = useState<{
    active: Key | null
    instant: boolean
  }>({ active: null, instant: false })

  const current = useRef<Key | null>(null)
  const pending = useRef<Key | null>(null)
  const until = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useLayoutEffect(() => () => clearTimeout(timer.current), [])

  function enter(id: Key, immediate = false) {
    clearTimeout(timer.current)
    pending.current = id

    const instant = immediate || current.current !== null || Date.now() < until.current
    function open() {
      pending.current = null
      current.current = id
      select({ active: id, instant })
    }

    if (instant || delay <= 0) {
      open()
    } else {
      timer.current = setTimeout(open, delay)
    }
  }

  function leave(id: Key) {
    if (pending.current === id) {
      clearTimeout(timer.current)
      pending.current = null
    }

    if (current.current === id) {
      current.current = null
      until.current = Date.now() + cooldown
      select({ active: null, instant: false })
    }
  }

  return <Delay.Provider value={{ ...selection, enter, leave }}>{children}</Delay.Provider>
}

/** Connect a unique key to the nearest delay group. Pass true to enter for keyboard focus. */
export function useDelayedItem(id: Key) {
  const group = useContext(Delay)
  const latest = useRef(group)

  useLayoutEffect(() => {
    latest.current = group
  })

  useLayoutEffect(() => () => latest.current?.leave(id), [id])
  if (!group) {
    throw new Error('useDelayedItem requires DelayedGroup')
  }

  return {
    open: group.active === id,
    instant: group.instant,
    enter: (immediate = false) => group.enter(id, immediate),
    leave: () => group.leave(id),
  }
}

type Targets = Map<Key, HTMLElement>
const Indicator = createContext<{
  nodes: Targets
  value: Key
  refresh: () => void
  highlighted: Key
  hover: (value: Key | null) => void
  foreground?: string
} | null>(null)

/** Register a selectable element and expose selection for foreground styling. */
export function useIndicatorTarget<T extends HTMLElement = HTMLButtonElement>(value: Key) {
  const group = useContext(Indicator)
  const ref = useRef<T | null>(null)
  const nodes = group?.nodes
  const refresh = group?.refresh

  useLayoutEffect(() => {
    const node = ref.current

    if (!node || !nodes) {
      return
    }

    nodes.set(value, node)
    refresh?.()
    return () => {
      nodes.delete(value)
      refresh?.()
    }
  }, [nodes, value, refresh])

  const { transition } = useMotion()

  if (!group) {
    throw new Error('useIndicatorTarget requires SharedIndicator')
  }

  const highlighted = group.highlighted === value

  return {
    ref,
    selected: group.value === value,
    highlighted,
    props: {
      ref,
      onPointerEnter(event: { pointerType: string }) {
        if (event.pointerType === 'mouse') {
          group.hover(value)
        }
      },
      onPointerLeave() {
        group.hover(null)
      },
      style: {
        color: highlighted ? group.foreground : undefined,
        transition: transition('reposition', ['color']),
      },
    },
  }
}

/** Move a single decorative layer between registered selection targets. */
export function SharedIndicator({
  value,
  children,
  style,
  indicatorStyle,
  appearance = 'background',
  inset = 0,
  movement = 'timing',
  followHover,
  foreground,
  renderIndicator,
}: {
  /** Highlight shape. */
  appearance?: 'underline' | 'background' | 'outline'
  /** Horizontal and vertical padding inside the selected target. */
  inset?: number | readonly [number, number]
  /** Movement driver. */
  movement?: 'spring' | 'timing'
  /** Follow registered mouse targets until the pointer leaves. */
  followHover?: boolean
  /** Active text color when targets spread their returned props. */
  foreground?: string
  /** Custom decorative content. */
  renderIndicator?: (key: Key) => ReactNode
  /** Currently selected target. */
  value: Key
  /** Elements registered with useIndicatorTarget. */
  children: ReactNode
  /** Layout overrides. */
  style?: One.CSSProperties
  /** Highlight overrides. */
  indicatorStyle?: One.CSSProperties
}) {
  const root = useRef<HTMLDivElement>(null)
  const [nodes] = useState<Targets>(() => new Map())
  const [, refresh] = useState(0)
  const [invalidate] = useState(() => () => refresh((n) => n + 1))
  const [rect, set] = useState<{
    x: number
    y: number
    width: number
    height: number
  }>()

  const [hovered, hover] = useState<Key | null>(null)
  const highlighted = followHover ? (hovered ?? value) : value
  const [dx, dy] = typeof inset === 'number' ? [inset, inset] : inset

  useLayoutEffect(() => {
    const container = root.current
    const target = nodes.get(highlighted)

    if (!container || !target) {
      set(undefined)
      return
    }

    function measure() {
      if (!container || !target) {
        return
      }

      const parent = container.getBoundingClientRect()
      const box = target.getBoundingClientRect()
      const x = box.left - parent.left + (container.scrollLeft || 0)
      const y = box.top - parent.top + (container.scrollTop || 0)
      const { width, height } = box

      set((old) =>
        old && old.x === x && old.y === y && old.width === width && old.height === height
          ? old
          : { x, y, width, height },
      )
    }

    measure()

    const observer = new ResizeObserver(measure)

    observer.observe(container)
    for (const node of nodes.values()) {
      observer.observe(node)
    }

    return () => observer.disconnect()
  })

  return (
    <Indicator.Provider
      value={{
        nodes,
        value,
        refresh: invalidate,
        highlighted,
        hover,
        foreground,
      }}
    >
      <div
        ref={root}
        style={{
          display: 'flex',
          flexDirection: 'row',
          position: 'relative',
          ...style,
        }}
      >
        {rect && (
          <Highlight
            movement={movement}
            x={rect.x + dx}
            y={rect.y + (appearance === 'underline' ? rect.height - dy - 2 : dy)}
            width={Math.max(0, rect.width - 2 * dx)}
            height={appearance === 'underline' ? 2 : Math.max(0, rect.height - 2 * dy)}
            style={{
              borderRadius: 8,
              ...(appearance === 'outline'
                ? { border: '2px solid currentColor' }
                : {
                    backgroundColor:
                      appearance === 'underline'
                        ? 'currentColor'
                        : 'light-dark(#00000010, #ffffff20)',
                  }),
              ...indicatorStyle,
            }}
          >
            {renderIndicator?.(highlighted)}
          </Highlight>
        )}
        {children}
      </div>
    </Indicator.Provider>
  )
}

function Highlight({
  movement,
  x,
  y,
  width,
  height,
  children,
  style,
}: {
  movement: 'timing' | 'spring'
  x: number
  y: number
  width: number
  height: number
  children: ReactNode
  style: One.CSSProperties
}) {
  const left = useValue(x),
    top = useValue(y),
    w = useValue(width),
    h = useValue(height)

  const policy = useMotion()
  const { stiffness, damping, mass } = policy.spring
  const duration = policy.duration('reposition')
  const easing = policy.curve('reposition')
  const immediate = !policy.amount

  useLayoutEffect(() => {
    function move(value: typeof left, target: number) {
      if (immediate || !duration) {
        value.set(target)
      } else {
        void value.setSource(
          movement === 'spring'
            ? Values.spring(target, { stiffness, damping, mass })
            : Values.timing(target, { duration, easing }),
        )
      }
    }

    move(left, x)
    move(top, y)
    move(w, width)
    move(h, height)
    return () => {
      for (const value of [left, top, w, h]) {
        value.stopAnimation()
      }
    }
  }, [
    left,
    top,
    w,
    h,
    x,
    y,
    width,
    height,
    movement,
    stiffness,
    damping,
    mass,
    duration,
    easing,
    immediate,
  ])

  return (
    <Rounded.div
      cornerRadius={8}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        pointerEvents: 'none',
        ...style,
      }}
      motion={{ translateX: left, translateY: top, width: w, height: h }}
    >
      {children}
    </Rounded.div>
  )
}
