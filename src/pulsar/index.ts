import { One } from 'one'
import { ios } from './ios.ts'

const presets = {
  selection: 'SystemSelection',
  'impact-light': 'SystemImpactLight',
  'impact-medium': 'SystemImpactMedium',
  'impact-heavy': 'SystemImpactHeavy',
  success: 'SystemNotificationSuccess',
  warning: 'SystemNotificationWarning',
  error: 'SystemNotificationError',
}

/** Named system feedback effects provided by Pulsar. */
export type HapticPreset = keyof typeof presets

/** A control point in a continuous haptic pattern. */
export type HapticPoint = {
  /** Whole milliseconds from the start of the pattern. */
  at: number
  /** Amplitude from 0 to 1. */
  intensity: number
  /** Sharpness from 0 to 1. Defaults to 0.5. */
  sharpness?: number
}

function backend() {
  return One.platform === 'ios' ? ios() : undefined
}

function unit(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 1
}

/** Check whether the current device supports Pulsar playback. */
export async function isHapticsSupported(): Promise<boolean> {
  return (await backend()?.isSupported()) ?? false
}

/** Play a system preset. Returns false when playback is unavailable. */
export async function playHaptic(preset: HapticPreset): Promise<boolean> {
  return (await backend()?.play(presets[preset])) ?? false
}

/**
 * Play a continuous envelope from time zero to its last control point.
 * Returns false for unavailable playback or an invalid envelope.
 */
export async function playHapticPattern(
  points: readonly HapticPoint[],
): Promise<boolean> {
  const engine = backend()

  if (!engine || points.length < 2 || points[0].at !== 0) {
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

  return engine.playPattern(times, intensities, sharpness)
}

/**
 * Start or update realtime feedback. Both values range from 0 to 1.
 * Returns false for unavailable playback or out-of-range values.
 */
export async function setRealtimeHaptics(
  intensity: number,
  sharpness = 0.5,
): Promise<boolean> {
  if (!unit(intensity) || !unit(sharpness)) {
    return false
  }

  return (await backend()?.setRealtime(intensity, sharpness)) ?? false
}

/** Stop current pattern or realtime output. */
export async function stopHaptics(): Promise<void> {
  await backend()?.stop()
}
