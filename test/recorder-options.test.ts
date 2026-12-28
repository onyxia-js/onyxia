import { expect, test } from 'bun:test'
import { resolveRecorderOptions } from '../src/recorder/options.ts'

test('recorder options validate PCM rate and channel requests', () => {
  expect(resolveRecorderOptions({ sampleRate: 44_100, channels: 1 }, { channels: 2 })).toEqual({
    sampleRate: 44_100,
    channels: 2,
  })

  expect(() =>
    resolveRecorderOptions({ sampleRate: 44_100, channels: 1 }, { sampleRate: 7_999 }),
  ).toThrow('sampleRate must be a whole number from 8000 to 192000')

  expect(() =>
    resolveRecorderOptions({ sampleRate: 44_100, channels: 1 }, { channels: 3 as 1 | 2 }),
  ).toThrow('channels must be 1 or 2')
})

test('duration limits must fit a WAV and represent at least a millisecond', () => {
  const options = { sampleRate: 48000, channels: 2 as const }

  for (const maxDurationSeconds of [0, -1, 0.0001, NaN, Infinity, 86400]) {
    expect(() => resolveRecorderOptions(options, { maxDurationSeconds })).toThrow(
      'maxDurationSeconds',
    )
  }
})
