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
  delay = 500,
  cooldown = 300,
  children,
}: {
  /** Initial wait in milliseconds. */
  delay?: number
  /** Grace period after closing in milliseconds. */
  cooldown?: number
  /** Consumers sharing a single active key. */
  children: ReactNode
}) {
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
    const instant =
      immediate || current.current !== null || Date.now() < until.current
    function open() {
      pending.current = null
      current.current = id
      select({ active: id, instant })
    }
    if (instant || delay <= 0) open()
    else timer.current = setTimeout(open, delay)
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
  return (
    <Delay.Provider value={{ ...selection, enter, leave }}>
      {children}
    </Delay.Provider>
  )
}

/** Connect a unique key to the nearest delay group. Pass true to enter for keyboard focus. */
export function useDelayedItem(id: Key) {
  const group = useContext(Delay)
  const latest = useRef(group)
  useLayoutEffect(() => {
    latest.current = group
  })
  useLayoutEffect(() => () => latest.current?.leave(id), [id])
  if (!group) throw new Error('useDelayedItem requires DelayedGroup')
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
} | null>(null)
/** Register a selectable element and expose selection for foreground styling. */
export function useIndicatorTarget<T extends HTMLElement = HTMLButtonElement>(
  value: Key,
) {
  const group = useContext(Indicator)
  const ref = useRef<T | null>(null)
  const nodes = group?.nodes
  const refresh = group?.refresh
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !nodes) return
    nodes.set(value, node)
    refresh?.()
    return () => {
      nodes.delete(value)
      refresh?.()
    }
  }, [nodes, value, refresh])
  if (!group) throw new Error('useIndicatorTarget requires SharedIndicator')
  return { ref, selected: group.value === value }
}

/** Move a single decorative layer between registered selection targets. */
export function SharedIndicator({
  value,
  children,
  style,
  indicatorStyle,
}: {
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
  const { transition } = useMotion()
  useLayoutEffect(() => {
    const container = root.current
    const target = nodes.get(value)
    if (!container || !target) {
      set(undefined)
      return
    }
    function measure() {
      if (!container || !target) return
      const parent = container.getBoundingClientRect()
      const box = target.getBoundingClientRect()
      const x = box.left - parent.left + (container.scrollLeft || 0)
      const y = box.top - parent.top + (container.scrollTop || 0)
      const { width, height } = box
      set((old) =>
        old &&
        old.x === x &&
        old.y === y &&
        old.width === width &&
        old.height === height
          ? old
          : { x, y, width, height },
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    for (const node of nodes.values()) observer.observe(node)
    return () => observer.disconnect()
  })
  return (
    <Indicator.Provider value={{ nodes, value, refresh: invalidate }}>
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
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              pointerEvents: 'none',
              borderRadius: 8,
              backgroundColor: 'light-dark(#00000010, #ffffff20)',
              ...indicatorStyle,
              width: rect.width,
              height: rect.height,
              transform: 'translate(' + rect.x + 'px, ' + rect.y + 'px)',
              transition: transition('reposition', [
                'transform',
                'width',
                'height',
              ]),
            }}
          />
        )}
        {children}
      </div>
    </Indicator.Provider>
  )
}
