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
