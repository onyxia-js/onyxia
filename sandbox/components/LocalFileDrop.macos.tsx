import { attachLocalFiles, readChunks, releaseAll } from 'onyxia/files'
import { useEffect, useRef, useState } from 'react'
import { NativeFileDrop } from '../native/OnyxiaFileDrop/NativeFileDrop.swift'

const maxBytes = 5 * 1024 * 1024

export default function LocalFileDrop() {
  const active = useRef<AbortController | null>(null)
  const [reading, setReading] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => () => active.current?.abort(), [])

  async function receive(payload: string) {
    if (active.current) return
    const controller = new AbortController()
    const { signal } = controller
    active.current = controller
    setReading(true)
    setStatus('Reading dropped files…')

    try {
      const uris: string[] = JSON.parse(payload)
      const result = await attachLocalFiles(uris.map((uri) => ({ uri })), {
        maxFiles: 4,
        maxTotalBytes: maxBytes,
        signal,
      })
      if (result.status !== 'attached') {
        if (!signal.aborted) {
          setStatus(result.status === 'missing'
            ? `Item ${result.index + 1} is unavailable or is a folder.`
            : result.status === 'unsupported'
              ? 'Local file intake is unavailable.'
              : result.reason === 'too-many-files'
                ? 'Drop up to four files.'
                : 'The selection could not be accepted within the 5 MiB limit.')
        }
        return
      }

      let bytes = 0
      try {
        for (const attachment of result.attachments) {
          await readChunks(attachment, { maxBytes: maxBytes - bytes, signal }, (chunk) => {
            bytes += chunk.length
          })
        }
      } finally {
        await releaseAll(result.attachments)
      }

      if (!signal.aborted) setStatus(`Read ${result.attachments.length} file(s) totaling ${bytes} bytes.`)
    } catch (error) {
      if (!signal.aborted) setStatus(error instanceof Error ? error.message : String(error))
    } finally {
      active.current = null
      if (!signal.aborted) setReading(false)
    }
  }

  return (
    <section aria-label="Drop local files">
      <p>Drop up to four local files here, 5 MiB total.</p>
      <div style={{ border: '1px dashed currentColor' }}>
        <NativeFileDrop enabled={!reading} style={{ width: '100%', height: 96 }} onFiles={(payload) => void receive(payload)} />
      </div>
      <p role="status">{status}</p>
    </section>
  )
}
