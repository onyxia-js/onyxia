import { useTweak } from 'onyxia/tweaks/index.js'
import type { MotionOptions } from './motion.js'

/** Register motion controls with the surrounding development TweakProvider. */
export function useMotionTweaks(
  base: MotionOptions = {},
  group = 'Polish',
): MotionOptions {
  const speed = useTweak(base.speed ?? 1, {
    group,
    name: 'Playback speed',
    input: { type: 'number', min: 0.1, max: 3, step: 0.1 },
  })
  const intensity = useTweak(
    typeof base.intensity === 'number'
      ? base.intensity
      : base.intensity === 'subtle'
        ? 0.5
        : base.intensity === 'none'
          ? 0
          : 1,
    {
      group,
      name: 'Intensity',
      input: { type: 'number', min: 0, max: 1, step: 0.05 },
    },
  )
  const reduce = useTweak(base.reducedMotion === 'always', {
    group,
    name: 'Simulate reduced motion',
  })
  const keyboard = useTweak(false, {
    group,
    name: 'Simulate keyboard activation',
  })
  const enter = useTweak(base.easing?.enter ?? ([0.16, 1, 0.3, 1] as const), {
    group,
    name: 'Entrance curve',
    input: { type: 'easing' },
  })
  const spring = useTweak(
    {
      stiffness: base.spring?.stiffness ?? 360,
      damping: base.spring?.damping ?? 36,
    },
    { group, name: 'Settling spring', input: { type: 'spring' } },
  )
  return {
    ...base,
    speed,
    intensity: keyboard || base.intensity === 'none' ? 'none' : intensity,
    reducedMotion: reduce ? 'always' : (base.reducedMotion ?? 'system'),
    spring: { ...base.spring, ...spring },
    easing: { ...base.easing, enter },
  }
}
