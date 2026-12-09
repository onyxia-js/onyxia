import { Link } from 'one'
import { attachFiles, readChunks, releaseAll, type BrowserFile } from 'onyxia/files'
import { useState } from 'react'

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/*', 'application/pdf', 'text/plain']

export default function FilesDropExample() {
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Drop or choose up to four images, PDFs, or text files, 5 MiB total.')

  async function attach(files: Iterable<BrowserFile>) {
    setBusy(true)
    try {
      const result = attachFiles(files, { maxFiles: 4, maxTotalBytes: MAX_BYTES, allowedMimeTypes: ALLOWED_TYPES })
      if (result.status !== 'attached') {
        setStatus(result.status === 'unsupported' ? 'File intake is unavailable.' : {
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
          if (!busy) void attach(event.dataTransfer.files)
        }}
      >
        <label>
          Choose files
          <input type="file" accept={ALLOWED_TYPES.join(',')} multiple disabled={busy} onChange={(event) => {
            if (event.currentTarget.files) void attach(event.currentTarget.files)
            event.currentTarget.value = ''
          }} />
        </label>
      </section>
      <p role="status">{status}</p>
    </main>
  )
}
