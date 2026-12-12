import { useReducedMotion } from 'one'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react'

/** Overrides inherited motion preferences for a subtree. */
export type MotionOptions = {
  /** Follow the device preference by default. */
  reducedMotion?: 'system' | 'always' | 'never'
  /** Skip keyboard transitions by default. */
  keyboardMotion?: 'none' | 'allow'
  /** Reduce travel or disable transitions. */
  intensity?: 'normal' | 'subtle' | 'none'
}

const Preferences = createContext<MotionOptions>({})
/** Optionally scope animation preferences to descendants. */
export function MotionProvider({
  children,
  ...options
}: MotionOptions & { /** Affected subtree. */ children: ReactNode }) {
  const parent = useContext(Preferences)
  return (
    <Preferences.Provider value={{ ...parent, ...options }}>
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
  const instant =
    reduced ||
    options.intensity === 'none' ||
    (keyboard && options.keyboardMotion !== 'allow')
  const amount = instant ? 0 : options.intensity === 'subtle' ? 0.5 : 1
  function duration(
    name: Exclude<keyof typeof motion, 'settle'>,
    ms = motion[name].duration,
  ) {
    return instant ? 0 : Math.max(0, ms)
  }
  function transition(
    name: Parameters<typeof duration>[0],
    properties: string[],
    ms?: number,
  ) {
    return instant
      ? 'none'
      : properties
          .map(
            (property) =>
              property + ' ' + duration(name, ms) + 'ms ' + motion[name].easing,
          )
          .join(', ')
  }
  return { instant, amount, duration, transition }
}
