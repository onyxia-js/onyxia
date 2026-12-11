import { RecorderError, type RecorderOptions } from 'onyxia/recorder/types.js'

export function resolveRecorderOptions(
  current: Required<RecorderOptions>,
  next?: RecorderOptions,
): Required<RecorderOptions> {
  const sampleRate = next?.sampleRate ?? current.sampleRate
  const channels = next?.channels ?? current.channels

  if (
    !Number.isSafeInteger(sampleRate) ||
    sampleRate < 8_000 ||
    sampleRate > 192_000
  ) {
    throw new RecorderError(
      'invalid-options',
      'sampleRate must be a whole number from 8000 to 192000.',
    )
  }

  if (channels !== 1 && channels !== 2) {
    throw new RecorderError('invalid-options', 'channels must be 1 or 2.')
  }

  return { sampleRate, channels }
}
