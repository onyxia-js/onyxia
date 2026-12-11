import { expect, test } from 'bun:test'
import { encodeWav, inspectWav } from '../src/recorder/wav.ts'

test('WAV encoding writes clamped interleaved 16-bit PCM and matching metadata', () => {
  const bytes = encodeWav([new Float32Array([-1, 0, 1])], 48_000)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe('RIFF')
  expect(String.fromCharCode(...bytes.subarray(8, 12))).toBe('WAVE')
  expect(view.getUint32(24, true)).toBe(48_000)
  expect(view.getUint32(40, true)).toBe(6)
  expect([
    view.getInt16(44, true),
    view.getInt16(46, true),
    view.getInt16(48, true),
  ]).toEqual([-32768, 0, 32767])

  expect(inspectWav(bytes)).toEqual({
    sampleRate: 48_000,
    channels: 1,
    durationSeconds: 3 / 48_000,
  })
})

test('WAV metadata accounts for interleaved stereo frames', () => {
  const bytes = encodeWav(
    [new Float32Array([0.25, -0.25]), new Float32Array([-0.5, 0.5])],
    16_000,
  )

  expect(inspectWav(bytes)).toEqual({
    sampleRate: 16_000,
    channels: 2,
    durationSeconds: 2 / 16_000,
  })
})

test('WAV metadata finds PCM format and data chunks after an optional odd-sized chunk', () => {
  const encoded = encodeWav([new Float32Array([0.25])], 44_100)
  const bytes = new Uint8Array(encoded.length + 12)

  bytes.set(encoded.subarray(0, 12))
  bytes.set([74, 85, 78, 75, 3, 0, 0, 0, 97, 98, 99, 0], 12)
  bytes.set(encoded.subarray(12), 24)
  new DataView(bytes.buffer).setUint32(4, bytes.length - 8, true)

  expect(inspectWav(bytes)).toEqual({
    sampleRate: 44_100,
    channels: 1,
    durationSeconds: 1 / 44_100,
  })
})

test('WAV metadata rejects an invalid or empty payload', () => {
  expect(() => inspectWav(new Uint8Array())).toThrow('invalid PCM WAV')

  const bytes = encodeWav([new Float32Array([0])], 44_100)

  bytes[0] = 0
  expect(() => inspectWav(bytes)).toThrow('invalid PCM WAV')
})
