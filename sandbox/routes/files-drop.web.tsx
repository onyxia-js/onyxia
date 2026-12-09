import { Link } from 'one'
import { attachDroppedFiles, attachFiles, readChunks, releaseAll } from 'onyxia/files'
import { useEffect, useState } from 'react'

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/*', 'application/pdf', 'text/plain']
const LIMITS = { maxFiles: 4, maxTotalBytes: MAX_BYTES, allowedMimeTypes: ALLOWED_TYPES }

export default function FilesDropExample() {
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Drop or choose up to four images, PDFs, or text files, 5 MiB total.')

  useEffect(() => setReady(true), [])

  async function attach(takeFiles: () => ReturnType<typeof attachDroppedFiles>) {
    setBusy(true)
    try {
      const result = takeFiles()
      if (result.status !== 'attached') {
        setStatus(result.status === 'unsupported' ? 'File intake is unavailable.' : {
          'directory-not-allowed': 'Folders cannot be attached. Choose individual files.',
          'too-many-files': 'Choose up to four files.',
          'total-too-large': 'The selection exceeds 5 MiB.',
          'file-too-large': 'A file exceeds the size limit.',
          'unknown-size': 'A file has no size metadata.',
          'mime-type-not-allowed': 'Choose images, PDFs, or plain text files.',
          'unknown-mime-type': 'A file has no reported type.',
          'extension-not-allowed': 'A file has an unsupported extension.',
        }[result.reason])
        return
      }
      let bytes = 0
      try {
        for (const file of result.attachments) {
          await readChunks(file, { maxBytes: MAX_BYTES - bytes }, (chunk) => {
            bytes += chunk.byteLength
          })
        }
      } finally {
        await releaseAll(result.attachments)
      }
      const count = result.attachments.length
      setStatus(`Read ${count} ${count === 1 ? 'file' : 'files'} (${bytes} bytes).`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main style={{ padding: 24 }}>
      <Link href="/files">File attachments</Link>
      <h1>Attach browser files</h1>
      <section
        aria-label="Drop files"
        style={{ border: '1px dashed currentColor', padding: 24 }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          if (ready && !busy) void attach(() => attachDroppedFiles(event.dataTransfer, LIMITS))
        }}
      >
        <label>
          Choose files
          <input type="file" accept={ALLOWED_TYPES.join(',')} multiple disabled={!ready || busy} onChange={(event) => {
            const files = event.currentTarget.files
            if (files) void attach(() => attachFiles(files, LIMITS))
            event.currentTarget.value = ''
          }} />
        </label>
      </section>
      <p role="status">{status}</p>
    </main>
  )
}
