import { Link } from 'one'
import { type Attachment, createAttachment, createAttachmentFromStream, downloadAttachment, getFileCapabilities, probeFileCapabilities, readRange, releaseAll, saveAttachmentAs } from 'onyxia/files'
import { type AttachmentPickerBackend, FileInput } from 'onyxia/files/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import AttachmentPreviewLink from '../components/AttachmentPreviewLink'

export default function FilesInputExample() {
  const [files, setFiles] = useState<readonly Attachment[]>([])
  const [capabilities, setCapabilities] = useState<ReturnType<typeof getFileCapabilities>>()
  const [busy, setBusy] = useState(false)
  const [pdfOnly, setPdfOnly] = useState(false)
  const [useSample, setUseSample] = useState(false)
  const [append, setAppend] = useState(false)
  const [status, setStatus] = useState('')
  const [offset, setOffset] = useState('0')
  const operationController = useRef<AbortController | null>(null)
  const owned = useRef<readonly Attachment[]>([])

  useEffect(() => {
    const available = getFileCapabilities()
    let mounted = true
    setCapabilities({ ...available, createAttachmentFromStream: false })
    void probeFileCapabilities().then((confirmed) => {
      if (mounted) setCapabilities(confirmed)
    })
    return () => {
      mounted = false
      operationController.current?.abort()
      void releaseAll(owned.current).catch(console.error)
      owned.current = []
    }
  }, [])

  function replace(next: readonly Attachment[]) {
    const removed = owned.current.filter((file) => !next.includes(file))
    owned.current = next
    setFiles(next)
    setStatus('')
    void releaseAll(removed).catch(console.error)
  }

  const canStreamSample = capabilities?.createAttachmentFromStream
  const pickSample = useCallback<AttachmentPickerBackend>(async ({ signal }) => {
    const bytes = new TextEncoder().encode('Sample attachment')
    const options = { mimeType: 'text/plain', signal }
    const result = canStreamSample
      ? await createAttachmentFromStream(
          'sample.txt',
          new ReadableStream<Uint8Array>({
            start(stream) {
              stream.enqueue(bytes)
              stream.close()
            },
          }),
          { ...options, maxBytes: bytes.length },
        )
      : await createAttachment('sample.txt', bytes, options)
    return result.status === 'attached'
      ? { status: 'picked', attachments: [result.attachment] }
      : result
  }, [canStreamSample])

  async function exportSelection() {
    if (files.length !== 1) return
    const controller = new AbortController()
    operationController.current = controller
    setBusy(true)
    setStatus('Choosing a destination…')
    try {
      const result = await saveAttachmentAs(files[0], {
        maxBytes: 5 * 1024 * 1024,
        signal: controller.signal,
        onProgress: ({ bytesRead }) => setStatus(`Copied ${bytesRead} bytes.`),
      })
      setStatus({ saved: 'File saved.', cancelled: 'Save cancelled.', unsupported: capabilities?.download ? 'This browser cannot confirm a save. Use Download selected file instead.' : 'Save as is unavailable on this device.' }[result])
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    } finally {
      operationController.current = null
      setBusy(false)
    }
  }

  async function readSelectionRange() {
    if (files.length !== 1) return
    const start = Number(offset)
    if (!/^\d+$/.test(offset) || !Number.isSafeInteger(start) || start > Number.MAX_SAFE_INTEGER - 16) {
      setStatus('Enter a valid nonnegative byte offset.')
      return
    }

    const controller = new AbortController()
    operationController.current = controller
    setBusy(true)
    setStatus('Reading byte range…')
    try {
      const bytes = await readRange(files[0], start, { maxBytes: 16, signal: controller.signal })
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(' ')
      setStatus(bytes.length
        ? `Read ${bytes.length} ${bytes.length === 1 ? 'byte' : 'bytes'} at offset ${start}. ${hex}`
        : `No bytes at offset ${start}.`)
    } catch (error) {
      setStatus(controller.signal.aborted ? 'Read cancelled.' : error instanceof Error ? error.message : String(error))
    } finally {
      operationController.current = null
      setBusy(false)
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

  const explainDownload = files.length === 1 && capabilities?.download && !capabilities.saveAs

  return (
    <main style={{ padding: 24, paddingTop: 'calc(24px + env(safe-area-inset-top))' }}>
      <Link href="/files">File attachments</Link>
      <h1>Controlled file input</h1>
      <p>Choose up to three {pdfOnly ? 'PDFs' : 'PDFs or text files'}, 5 MiB total.</p>
      <label>
        <input type="checkbox" checked={pdfOnly} onChange={(event) => setPdfOnly(event.currentTarget.checked)} />
        PDFs only
      </label>
      {capabilities?.createAttachment && (
        <label>
          <input type="checkbox" checked={useSample} onChange={(event) => setUseSample(event.currentTarget.checked)} />
          Use sample picker
        </label>
      )}
      <label>
        <input type="checkbox" checked={append} onChange={(event) => setAppend(event.currentTarget.checked)} />
        Add to selection
      </label>
      <FileInput
        value={files}
        selectionMode={append ? 'append' : 'replace'}
        onChange={replace}
        pick={useSample ? pickSample : undefined}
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
        acceptPaste
        disabled={busy}
        maxFiles={3}
        maxTotalBytes={5 * 1024 * 1024}
      />
      <AttachmentPreviewLink file={files.length === 1 ? files[0] : undefined} />
      {files.length === 1 && (
        <div>
          <label>
            Byte offset
            <input value={offset} inputMode="numeric" disabled={busy} onChange={(event) => setOffset(event.currentTarget.value)} />
          </label>
          <button type="button" disabled={busy} onClick={readSelectionRange}>Read up to 16 bytes</button>
        </div>
      )}
      {capabilities?.saveAs && <button type="button" disabled={busy || files.length !== 1} onClick={exportSelection}>Save selected file as</button>}
      {capabilities?.download && <button type="button" disabled={busy || files.length !== 1} aria-describedby={explainDownload ? 'selected-download-help' : undefined} onClick={downloadSelection}>Download selected file</button>}
      {explainDownload && <p id="selected-download-help">Your browser chooses where downloads are saved.</p>}
      {busy && <button type="button" onClick={() => operationController.current?.abort()}>Cancel transfer</button>}
      {status && <p role="status">{status}</p>}
    </main>
  )
}
