import { RecorderError, type RecorderOptions } from 'onyxia/recorder/types.js'

type ResolvedOptions = Required<Pick<RecorderOptions, 'sampleRate' | 'channels'>> & RecorderOptions

export function resolveRecorderOptions(
  current: ResolvedOptions,
  next?: RecorderOptions,
): ResolvedOptions {
  const sampleRate = next?.sampleRate ?? current.sampleRate
  const channels = next?.channels ?? current.channels

  if (!Number.isSafeInteger(sampleRate) || sampleRate < 8_000 || sampleRate > 192_000) {
    throw new RecorderError(
      'invalid-options',
      'sampleRate must be a whole number from 8000 to 192000.',
    )
  }

  if (channels !== 1 && channels !== 2) {
    throw new RecorderError('invalid-options', 'channels must be 1 or 2.')
  }

  const maxDurationSeconds = next?.maxDurationSeconds

  if (maxDurationSeconds !== undefined) {
    if (
      !Number.isFinite(maxDurationSeconds) ||
      maxDurationSeconds < 0.001 ||
      maxDurationSeconds * sampleRate * channels * 2 > 0xffffffff - 36
    ) {
      throw new RecorderError(
        'invalid-options',
        'maxDurationSeconds must fit a WAV and be at least one millisecond.',
      )
    }

    return { sampleRate, channels, maxDurationSeconds }
  }

  return { sampleRate, channels }
}
