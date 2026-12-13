import { useReducedMotion } from 'one'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react'

type Phase = Exclude<keyof typeof motion, 'settle'>
type Curve = readonly [number, number, number, number]
const standard: Curve = [0.16, 1, 0.3, 1]
const reposition: Curve = [0.65, 0, 0.35, 1]
/** Overrides inherited motion preferences for a subtree. */
export type MotionOptions = {
  /** Follow the device preference by default. */
  reducedMotion?: 'system' | 'always' | 'never'
  /** Skip keyboard transitions by default. */
  keyboardMotion?: 'none' | 'allow'
  /** Spatial multiplier from 0 to 1. Zero keeps fades. Use none to skip all transitions. */
  intensity?: 'normal' | 'subtle' | 'none' | number
  /** Positive playback multiplier. */
  speed?: number
  /** Per-phase milliseconds before playback scaling. */
  durations?: Partial<Record<Phase, number>>
  /** Per-phase cubic Bézier control points. */
  easing?: Partial<Record<Phase, Curve>>
  /** Physical parameters before playback scaling. */
  spring?: Partial<typeof motion.settle>
  /** Retain only fades when reduced motion is active. */
  reducedMotionBehavior?: 'instant' | 'opacity'
  /** Allow animated pointer hover. */
  hoverMotion?: 'allow' | 'none'
  /** Cap sequential delays in milliseconds or disable them. */
  stagger?: false | number
}

const Preferences = createContext<MotionOptions>({})
/** Optionally scope animation preferences to descendants. */
export function MotionProvider({
  children,
  ...options
}: MotionOptions & { /** Affected subtree. */ children: ReactNode }) {
  const parent = useContext(Preferences)
  return (
    <Preferences.Provider
      value={{
        ...parent,
        ...options,
        durations: { ...parent.durations, ...options.durations },
        easing: { ...parent.easing, ...options.easing },
        spring: { ...parent.spring, ...options.spring },
      }}
    >
      {children}
    </Preferences.Provider>
  )
}

let keyboard = false
const listeners = new Set<() => void>()
function change(value: boolean) {
  if (keyboard === value) return
  keyboard = value
  for (const notify of listeners) notify()
}
const key = () => change(true)
const pointer = () => change(false)

/** Track keyboard modality independently of animation preferences. */
export function useKeyboardInput() {
  const [active, set] = useState(keyboard)
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return
    const update = () => set(keyboard)
    if (!listeners.size) {
      document.addEventListener('keydown', key, true)
      document.addEventListener('pointerdown', pointer, true)
    }
    listeners.add(update)
    update()
    return () => {
      listeners.delete(update)
      if (!listeners.size) {
        document.removeEventListener('keydown', key, true)
        document.removeEventListener('pointerdown', pointer, true)
      }
    }
  }, [])
  return active
}

const out = 'cubic-bezier(0.16,1,0.3,1)'
function preset(duration: number, easing = out) {
  return { duration, easing }
}
/** Default durations in milliseconds and easing curves for custom renderers. */
export const motion = {
  /** Pointer compression. */
  press: preset(100),
  /** Pointer highlight. */
  hover: preset(120, 'ease'),
  /** Appearance. */
  enter: preset(180),
  /** Departure. */
  exit: preset(125),
  /** Movement between destinations. */
  reposition: preset(200, 'cubic-bezier(0.65,0,0.35,1)'),
  /** Release spring parameters. */
  settle: { stiffness: 360, damping: 36, mass: 1 },
  /** Acknowledgement. */
  feedback: preset(150),
  /** Occasional emphasis. */
  emphasis: preset(250),
}
/** Resolve motion preferences into distance multiplier, timing and CSS transitions. */
export function useMotion() {
  const options = useContext(Preferences)
  const system = useReducedMotion()
  const keyboard = useKeyboardInput()
  const reduced =
    options.reducedMotion === 'always' ||
    (options.reducedMotion !== 'never' && system)
  return resolveMotion(options, !!reduced, keyboard)
}

export function resolveMotion(
  options: MotionOptions = {},
  reduced = false,
  keyboard = false,
) {
  const instant =
    (reduced && options.reducedMotionBehavior !== 'opacity') ||
    options.intensity === 'none' ||
    (keyboard && options.keyboardMotion !== 'allow')
  const intensity = options.intensity
  const amount =
    instant || reduced
      ? 0
      : typeof intensity === 'number'
        ? Math.min(1, Math.max(0, intensity))
        : intensity === 'subtle'
          ? 0.5
          : 1
  const speed =
    options.speed && Number.isFinite(options.speed) && options.speed > 0
      ? options.speed
      : 1
  const stagger =
    amount === 0 || options.stagger === false
      ? 0
      : Math.max(0, options.stagger ?? Infinity)
  const spring = { ...motion.settle, ...options.spring }
  // Time scaling in the spring equation squares the stiffness multiplier.
  spring.stiffness *= speed * speed
  spring.damping *= speed
  function duration(
    name: Phase,
    ms = options.durations?.[name] ?? motion[name].duration,
  ) {
    return instant || (name === 'hover' && options.hoverMotion === 'none')
      ? 0
      : Math.max(0, ms) / speed
  }
  function curve(name: Phase): Curve {
    return (
      options.easing?.[name] ??
      (name === 'reposition'
        ? reposition
        : name === 'hover'
          ? [0.25, 0.1, 0.25, 1]
          : standard)
    )
  }
  function easing(name: Phase) {
    return 'cubic-bezier(' + curve(name).join(',') + ')'
  }
  function transition(name: Phase, properties: string[], ms?: number) {
    const time = duration(name, ms)
    return !time
      ? 'none'
      : properties
          .map((property) => property + ' ' + time + 'ms ' + easing(name))
          .join(', ')
  }
  return {
    instant,
    amount,
    speed,
    spring,
    stagger,
    duration,
    curve,
    easing,
    transition,
    reduced,
  }
}
