import { backend } from 'onyxia/pulsar/backend.js'

const presets = {
  selection: 'SystemSelection',
  'impact-light': 'SystemImpactLight',
  'impact-medium': 'SystemImpactMedium',
  'impact-heavy': 'SystemImpactHeavy',
  success: 'SystemNotificationSuccess',
  warning: 'SystemNotificationWarning',
  error: 'SystemNotificationError',
}

/**
 * Named system feedback effects provided by Pulsar.
 * @platform ios android
 */
export type HapticPreset = keyof typeof presets

/**
 * A control point in a continuous haptic pattern.
 * @platform ios android
 */
export type HapticPoint = {
  /** Whole milliseconds from the start of the pattern. */
  at: number
  /** Amplitude from 0 to 1. */
  intensity: number
  /** Sharpness from 0 to 1. Defaults to 0.5. */
  sharpness?: number
}

function unit(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 1
}

/**
 * Check whether the current device supports Pulsar playback.
 *
 * @platform ios android
 * @featured
 */
export async function isHapticsSupported(): Promise<boolean> {
  return backend.isSupported()
}

/**
 * Play a system preset. Returns false when playback is unavailable.
 *
 * @platform ios android
 * @featured
 */
export async function playHaptic(preset: HapticPreset): Promise<boolean> {
  return backend.play(presets[preset])
}

/**
 * Play a continuous envelope from time zero to its last control point.
 * Returns false for unavailable playback or an invalid envelope.
 *
 * @platform ios android
 * @featured
 */
export async function playHapticPattern(
  points: readonly HapticPoint[],
): Promise<boolean> {
  if (points.length < 2 || points[0].at !== 0) {
    return false
  }

  const times: number[] = []
  const intensities: number[] = []
  const sharpness: number[] = []
  let previous = -1

  for (const point of points) {
    const texture = point.sharpness ?? 0.5

    if (
      !Number.isSafeInteger(point.at) ||
      point.at <= previous ||
      !unit(point.intensity) ||
      !unit(texture)
    ) {
      return false
    }

    times.push(point.at)
    intensities.push(point.intensity)
    sharpness.push(texture)
    previous = point.at
  }

  return backend.playPattern(times, intensities, sharpness)
}

/**
 * Start or update realtime feedback. Both values range from 0 to 1.
 * Returns false for unavailable playback or out-of-range values.
 * @platform ios android
 */
export async function setRealtimeHaptics(
  intensity: number,
  sharpness = 0.5,
): Promise<boolean> {
  if (!unit(intensity) || !unit(sharpness)) {
    return false
  }

  return backend.setRealtime(intensity, sharpness)
}

/**
 * Stop current pattern or realtime output.
 * @platform ios android
 */
export async function stopHaptics(): Promise<void> {
  await backend.stop()
}
