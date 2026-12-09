import { Link } from 'one'
import { type Attachment, downloadAttachment, getFileCapabilities, releaseAll, saveAttachmentAs } from 'onyxia/files'
import { FileInput } from 'onyxia/files/react'
import { useEffect, useRef, useState } from 'react'
import AttachmentPreviewLink from '../components/AttachmentPreviewLink'

export default function FilesInputExample() {
  const [files, setFiles] = useState<readonly Attachment[]>([])
  const [capabilities, setCapabilities] = useState<ReturnType<typeof getFileCapabilities>>()
  const [saving, setSaving] = useState(false)
  const [pdfOnly, setPdfOnly] = useState(false)
  const [status, setStatus] = useState('')
  const exportController = useRef<AbortController | null>(null)
  const owned = useRef<readonly Attachment[]>([])

  useEffect(() => {
    setCapabilities(getFileCapabilities())
    return () => {
      exportController.current?.abort()
      void releaseAll(owned.current).catch(console.error)
      owned.current = []
    }
  }, [])

  function replace(next: readonly Attachment[]) {
    const removed = owned.current.filter((file) => !next.includes(file))
    owned.current = next
    setFiles(next)
    void releaseAll(removed).catch(console.error)
  }

  async function exportSelection() {
    if (files.length !== 1) return
    const controller = new AbortController()
    exportController.current = controller
    setSaving(true)
    setStatus('Choosing a destination…')
    try {
      const result = await saveAttachmentAs(files[0], {
        maxBytes: 5 * 1024 * 1024,
        signal: controller.signal,
        onProgress: ({ bytesRead }) => setStatus(`Copied ${bytesRead} bytes.`),
      })
      setStatus({ saved: 'File saved.', cancelled: 'Save cancelled.', unsupported: 'Save as is unavailable.' }[result])
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    } finally {
      exportController.current = null
      setSaving(false)
    }
  }

  function downloadSelection() {
    if (files.length !== 1) return
    try {
      const result = downloadAttachment(files[0])
      setStatus(result === 'requested'
        ? 'Download requested. Check your browser downloads.'
        : 'Downloads are unavailable here.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <main style={{ padding: 24, paddingTop: 'calc(24px + env(safe-area-inset-top))' }}>
      <Link href="/files">File attachments</Link>
      <h1>Controlled file input</h1>
      <p>Choose up to three {pdfOnly ? 'PDFs' : 'PDFs or text files'}, 5 MiB total.</p>
      <label>
        <input type="checkbox" checked={pdfOnly} onChange={(event) => setPdfOnly(event.currentTarget.checked)} />
        PDFs only
      </label>
      <FileInput
        value={files}
        onChange={replace}
        messages={{
          chooseFiles: 'Choose attachments',
          dropHint: pdfOnly ? 'or drop PDFs here' : 'or drop PDFs and text files here',
          clearSelection: 'Clear attachments',
          status: { 'mime-type-not-allowed': pdfOnly ? 'Choose a PDF file.' : 'Choose a PDF or plain text file.' },
        }}
        type={pdfOnly ? ['application/pdf'] : ['application/pdf', 'text/plain']}
        allowedExtensions={pdfOnly ? ['pdf'] : ['pdf', 'txt']}
        multiple
        acceptDrop
        disabled={saving}
        maxFiles={3}
        maxTotalBytes={5 * 1024 * 1024}
      />
      <AttachmentPreviewLink file={files.length === 1 ? files[0] : undefined} />
      {capabilities?.saveAs && <button type="button" disabled={saving || files.length !== 1} onClick={exportSelection}>Save selected file as</button>}
      {capabilities?.download && <button type="button" disabled={saving || files.length !== 1} onClick={downloadSelection}>Download selected file</button>}
      {saving && <button type="button" onClick={() => exportController.current?.abort()}>Cancel transfer</button>}
      {status && <p role="status">{status}</p>}
    </main>
  )
}
