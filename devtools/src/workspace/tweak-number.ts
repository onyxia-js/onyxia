import type { TweakEntry } from 'onyxia/tweaks'

export function parseTweakNumber(
  text: string,
  { min, max }: Extract<TweakEntry['input'], { type: 'number' }>,
) {
  const value = Number(text)

  if (!text.trim() || !Number.isFinite(value)) {
    return { error: 'Enter a number.' }
  }

  if (min !== undefined && value < min) {
    return { error: `Enter a number of at least ${min}.` }
  }

  if (max !== undefined && value > max) {
    return { error: `Enter a number no greater than ${max}.` }
  }

  return { value }
}

function decimalPlaces(value: number) {
  const [coefficient, exponent] = String(value).split('e')
  const fraction = coefficient.split('.')[1] ?? ''

  return Math.max(0, fraction.length - Number(exponent ?? 0))
}

// Round only the arithmetic noise beyond the decimal places of both inputs.
// An exact edit can have more places than the configured increment.
export function stepTweakNumber(value: number, delta: number) {
  const next = value + delta

  if (Number.isInteger(value) && Number.isInteger(delta)) {
    return next
  }

  const places = Math.max(decimalPlaces(value), decimalPlaces(delta))

  return places <= 100 ? Number(next.toFixed(places)) : next
}
