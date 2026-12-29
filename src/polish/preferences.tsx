import { createContext, useContext, type ReactNode } from 'react'
import { Corners, type CornerRenderer } from './corners.js'
import { MotionProvider, type MotionOptions } from './motion.js'
import type { PressOptions, FocusOptions, SurfaceOptions } from './elements.js'

/** Application defaults for opt-in enhancements. */
export type PolishOptions = {
  /** Render rounded primitives with this geometry. Pass false to restore ordinary radii. */
  corners?: CornerRenderer | false
  /** Motion overrides passed to MotionProvider. */
  motion?: MotionOptions
  /** Pointer feedback. */
  press?: Omit<PressOptions, 'disabled'>
  /** Keyboard focus treatment. */
  focusRing?: FocusOptions
  /** Container treatment. */
  surface?: SurfaceOptions
  /** Initial and subsequent preview timing. */
  delayedGroup?: {
    /** Initial wait in milliseconds. */
    delay?: number
    /** Grace period in milliseconds. */
    cooldown?: number
  }
}

const Preferences = createContext<Omit<PolishOptions, 'motion'>>({})

/** Read the nearest merged interaction defaults. */
export function usePolish() {
  return useContext(Preferences)
}

/** Scope interaction defaults and motion preferences to a subtree. */
export function PolishProvider({
  children,
  corners,
  motion,
  press,
  focusRing,
  surface,
  delayedGroup,
}: PolishOptions & {
  /** Affected subtree. */
  children: ReactNode
}) {
  const parent = usePolish()

  const renderer = corners ?? parent.corners

  return (
    <Preferences.Provider
      value={{
        corners: renderer,
        press: { ...parent.press, ...press },
        focusRing: { ...parent.focusRing, ...focusRing },
        surface: {
          ...parent.surface,
          ...surface,
          elevations: { ...parent.surface?.elevations, ...surface?.elevations },
        },
        delayedGroup: { ...parent.delayedGroup, ...delayedGroup },
      }}
    >
      <Corners.Provider value={renderer ?? false}>
        <MotionProvider {...motion}>{children}</MotionProvider>
      </Corners.Provider>
    </Preferences.Provider>
  )
}
