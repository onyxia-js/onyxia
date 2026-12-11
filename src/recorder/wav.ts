/** Create the canonical 44-byte header for 16-bit PCM WAV data. */
export function wavHeader(
  dataLength: number,
  sampleRate: number,
  channels: number,
) {
  const bytes = new Uint8Array(44)
  const view = new DataView(bytes.buffer)
  const text = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index++) {
      view.setUint8(offset + index, value.charCodeAt(index))
    }
  }

  text(0, 'RIFF')
  view.setUint32(4, 36 + dataLength, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * channels * 2, true)
  view.setUint16(32, channels * 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, dataLength, true)
  return bytes
}

/** Encode interleaved float PCM channels into a complete 16-bit WAV file. */
export function encodeWav(
  channels: readonly Float32Array[],
  sampleRate: number,
) {
  const channelCount = channels.length
  const frames = channels.reduce(
    (maximum, values) => Math.max(maximum, values.length),
    0,
  )

  const dataLength = frames * channelCount * 2
  const bytes = new Uint8Array(44 + dataLength)

  bytes.set(wavHeader(dataLength, sampleRate, channelCount))

  const view = new DataView(bytes.buffer)

  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channelCount; channel++) {
      const sample = Math.max(-1, Math.min(1, channels[channel][frame] ?? 0))

      view.setInt16(
        44 + (frame * channelCount + channel) * 2,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true,
      )
    }
  }

  return bytes
}

/** Read format metadata from a finalized 16-bit PCM WAV. */
export function inspectWav(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const text = (offset: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + 4))

  const invalid = () =>
    new Error('The audio backend returned an invalid PCM WAV file')

  if (
    bytes.length < 44 ||
    text(0) !== 'RIFF' ||
    text(8) !== 'WAVE' ||
    view.getUint32(4, true) !== bytes.length - 8
  ) {
    throw invalid()
  }

  let channels = 0
  let sampleRate = 0
  let dataLength: number | undefined
  let offset = 12

  while (offset + 8 <= bytes.length) {
    const kind = text(offset)
    const length = view.getUint32(offset + 4, true)
    const end = offset + 8 + length

    if (end > bytes.length) {
      throw invalid()
    }

    if (kind === 'fmt ') {
      if (sampleRate || length < 16) {
        throw invalid()
      }

      const format = view.getUint16(offset + 8, true)

      channels = view.getUint16(offset + 10, true)
      sampleRate = view.getUint32(offset + 12, true)

      const byteRate = view.getUint32(offset + 16, true)
      const blockAlign = view.getUint16(offset + 20, true)
      const bitsPerSample = view.getUint16(offset + 22, true)

      if (
        format !== 1 ||
        (channels !== 1 && channels !== 2) ||
        !sampleRate ||
        blockAlign !== channels * 2 ||
        byteRate !== sampleRate * channels * 2 ||
        bitsPerSample !== 16
      ) {
        throw invalid()
      }
    } else if (kind === 'data') {
      if (dataLength !== undefined) {
        throw invalid()
      }

      dataLength = length
    }

    offset = end + (length % 2)
  }

  if (
    offset !== bytes.length ||
    !sampleRate ||
    dataLength === undefined ||
    dataLength === 0 ||
    dataLength % (channels * 2) !== 0
  ) {
    throw invalid()
  }

  return {
    sampleRate,
    channels,
    durationSeconds: dataLength / (sampleRate * channels * 2),
  }
}
