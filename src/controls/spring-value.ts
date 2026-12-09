/** Physical parameters for a spring with unit mass and zero initial velocity. */
export type SpringParameters = Readonly<{
  /** Positive stiffness from 1 to 1000. */
  stiffness: number
  /** Damping from 0 to 100. Zero damping keeps oscillating. */
  damping: number
}>

export const springBounds = {
  stiffness: { min: 1, max: 1000 },
  damping: { min: 0, max: 100 },
} as const

export function isSpringParameters(value: unknown): value is SpringParameters {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 2) {
    return false
  }

  const { stiffness, damping } = value as Partial<SpringParameters>

  return (
    Object.hasOwn(value, 'stiffness') &&
    Object.hasOwn(value, 'damping') &&
    typeof stiffness === 'number' &&
    stiffness >= springBounds.stiffness.min &&
    stiffness <= springBounds.stiffness.max &&
    typeof damping === 'number' &&
    damping >= springBounds.damping.min &&
    damping <= springBounds.damping.max
  )
}

export function sameSpringParameters(a: SpringParameters, b: SpringParameters) {
  return a.stiffness === b.stiffness && a.damping === b.damping
}

const tolerance = 0.02
const previewLimit = 8
const sampleRate = 60

/** Samples and measurements of a unit step from rest to the target. */
export type SpringResponse = {
  /** Maximum distance past the target, as a percentage of the full travel. */
  overshootPercent: number
  /** Time until the response stays within 2% of the target, or null beyond the eight-second preview. */
  settlingMs: number | null
  /** Length of the preview timeline in milliseconds. */
  durationMs: number
  /** Preview keyframes, with times in milliseconds and the target at 1. */
  samples: readonly Readonly<{ at: number; value: number }>[]
}

/** Analyze a spring and sample its progress for plotting or replay. */
export function analyzeSpring(parameters: SpringParameters): SpringResponse {
  if (!isSpringParameters(parameters)) {
    throw new RangeError('Invalid spring parameters.')
  }

  const { stiffness, damping } = parameters
  const rate = damping / 2
  const discriminant = rate * rate - stiffness
  let error: (time: number) => number
  let overshootPercent = 0
  let lastPeak = 0
  let nextPeak = Infinity

  // Around critical damping, use the limiting expression to avoid cancellation.
  if (Math.abs(discriminant) <= stiffness * 1e-9) {
    error = (time) => (1 + rate * time) * Math.exp(-rate * time)
  } else if (discriminant > 0) {
    const fast = -rate - Math.sqrt(discriminant)
    const slow = stiffness / fast

    error = (time) =>
      (fast * Math.exp(slow * time) - slow * Math.exp(fast * time)) /
      (fast - slow)
  } else {
    const frequency = Math.sqrt(-discriminant)
    const halfPeriod = Math.PI / frequency

    error = (time) =>
      Math.exp(-rate * time) *
      (Math.cos(frequency * time) +
        (rate / frequency) * Math.sin(frequency * time))

    overshootPercent = Math.exp(-rate * halfPeriod) * 100
    if (rate > 0) {
      // Consecutive extrema decay exponentially. Only the last one outside the
      // tolerance can lead to the crossing that actually settles the spring.
      const peaksOutside = Math.ceil(-Math.log(tolerance) / (rate * halfPeriod))

      lastPeak = (peaksOutside - 1) * halfPeriod
      nextPeak = peaksOutside * halfPeriod
    }
  }

  const limit = Math.min(nextPeak, previewLimit)
  let settlingMs: number | null = null

  if (
    rate > 0 &&
    lastPeak < limit &&
    Math.abs(error(limit)) <= tolerance + 1e-12
  ) {
    let low = lastPeak
    let high = limit

    for (let i = 0; i < 32; i++) {
      const middle = (low + high) / 2

      if (Math.abs(error(middle)) > tolerance) {
        low = middle
      } else {
        high = middle
      }
    }

    settlingMs = Math.round(high * 1000)
  }

  const durationMs =
    settlingMs === null
      ? previewLimit * 1000
      : Math.min(previewLimit * 1000, settlingMs + 200)

  const frames = Math.ceil((durationMs * sampleRate) / 1000)
  const samples = Array.from({ length: frames + 1 }, (_, index) => {
    const at = (index * durationMs) / frames

    return { at, value: index === 0 ? 0 : 1 - error(at / 1000) }
  })

  return { overshootPercent, settlingMs, durationMs, samples }
}
