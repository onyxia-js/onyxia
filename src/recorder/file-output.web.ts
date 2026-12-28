import { One } from 'one'
import { wavHeader } from './wav.js'
import { RecorderError } from './types.js'

export async function openRecordingFile(onFailure: (error: unknown) => void) {
  if (!navigator.storage?.getDirectory) {
    throw new RecorderError('unsupported', 'Recording to a file requires browser private storage.')
  }

  const { File, Paths } = One.FileSystem
  const file = new File(Paths.cache, `onyxia-${crypto.randomUUID()}.wav`)
  let directory = await navigator.storage.getDirectory()

  for (const part of new URL(file.parentDirectory.uri).pathname.split('/').filter(Boolean)) {
    directory = await directory.getDirectoryHandle(decodeURIComponent(part), { create: true })
  }

  const entry = await directory.getFileHandle(file.name, { create: true })
  const remove = () => directory.removeEntry(file.name).catch(() => {})
  const output = await entry.createWritable().catch(async (error: unknown) => {
    await remove()
    throw error
  })

  let pending = Promise.resolve()
  let queued = 0
  let length = 0
  let closed = false
  let failure: unknown
  // Combine short audio worklet blocks into fewer storage operations.
  let block = new Uint8Array(65536)
  let used = 0
  // Microphone callbacks cannot await disk writes. Bound the backlog on slow devices.
  function append(bytes: Uint8Array<ArrayBuffer>) {
    if (closed) {
      return
    }

    if (
      queued + used + bytes.length > 4 * 1024 * 1024 ||
      length + used + bytes.length > 0xffffffff - 36
    ) {
      onFailure(
        new RecorderError(
          'capture-failed',
          'Recording exceeded the write buffer or WAV size limit.',
        ),
      )

      return
    }

    if (used + bytes.length > block.length) {
      flushBlock()
    }

    block.set(bytes, used)
    used += bytes.length
  }

  function flushBlock() {
    if (!used) {
      return
    }

    const bytes = block.subarray(0, used)

    block = new Uint8Array(65536)
    used = 0
    queued += bytes.length

    const position = 44 + length

    length += bytes.length
    pending = pending
      .then(async () => {
        if (closed) {
          return
        }

        await output.write({ type: 'write', position, data: bytes })
        queued -= bytes.length
      })
      .catch((error: unknown) => {
        failure = error
        if (!closed) {
          onFailure(error)
        }
      })
  }

  async function discard() {
    if (closed) {
      return
    }

    closed = true
    await output.abort().catch(() => {})
    await remove()
  }

  return {
    append,
    discard,
    async finish(rate: number, channels: number) {
      flushBlock()
      await pending
      if (closed) {
        throw failure ?? new RecorderError('capture-failed', 'The recording was discarded.')
      }

      await output.write({ type: 'write', position: 0, data: wavHeader(length, rate, channels) })
      await output.close()
      closed = true
      return file.uri
    },
  }
}
