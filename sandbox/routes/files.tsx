import { Link, One } from 'one'
import { type AttachmentMedia, download, getFileCapabilities, isFileError, listStoredFiles, openStoredFile, pickMedia, probeFileCapabilities, readBytes, release, removeStoredFile, saveAs, storeAttachment, storeFile, suggestFileName, type StoredFile, type StoredFileEntry, type StoreResult } from 'onyxia/files'
import { useAttachmentPicker } from 'onyxia/files/react'
import { useEffect, useRef, useState } from 'react'
import LocalFileDrop from '../components/LocalFileDrop'

const lastCopyKey = 'onyxia.sandbox.files.last-copy'

function readLastCopy(): StoredFile | undefined {
  const record = One.Storage.getItem(lastCopyKey)
  if (!record) return
  const stored = JSON.parse(record) as StoredFile | null
  if (stored && typeof stored.uri === 'string' && typeof stored.name === 'string' && typeof stored.size === 'number') {
    return stored
  }
}

export default function FilesExample() {
  const [status, setStatus] = useState('Choose a file up to 5 MiB.')
  const [capabilities, setCapabilities] = useState<ReturnType<typeof getFileCapabilities>>()
  const [busy, setBusy] = useState(false)
  const [file, setFile] = useState<{ name: string; mimeType?: string; media?: AttachmentMedia; bytes: Uint8Array }>()
  const [lastStored, setLastStored] = useState<StoredFile>()
  const [inventory, setInventory] = useState<readonly StoredFileEntry[]>([])
  const picker = useAttachmentPicker()
  const mediaPicker = useAttachmentPicker(pickMedia)
  const active = useRef<AbortController | null>(null)

  useEffect(() => {
    let mounted = true
    const available = getFileCapabilities()
    setCapabilities({ ...available, storeFile: false })
    if (!available.pick) setStatus('Attachments unavailable.')
    if (available.openStoredFile) {
      try {
        setLastStored(readLastCopy())
      } catch {
        setStatus('The last saved file record could not be loaded.')
      }
    }
    void probeFileCapabilities().then((confirmed) => {
      if (mounted) setCapabilities(confirmed)
    })
    return () => {
      mounted = false
      active.current?.abort()
    }
  }, [])

  function reportStoredCopy(result: StoreResult) {
    if (result.status !== 'stored') {
      setStatus('App-private storage is unavailable.')
      return
    }

    const stored = result.file
    setInventory([])
    const message = `Stored ${stored.name} (${stored.size} bytes) in app-private storage.`
    setLastStored(stored)
    try {
      One.Storage.setItem(lastCopyKey, JSON.stringify(stored))
      setStatus(message)
    } catch {
      setStatus(`${message} The record could not be saved for the next launch.`)
    }
  }

  async function attach(keep = false, media = false) {
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setStatus(media ? 'Choosing media…' : 'Choosing a file…')
    try {
      const result = await (media ? mediaPicker : picker).open(keep ? {} : { maxFileBytes: 5 * 1024 * 1024 })
      if (result.status === 'rejected') {
        setStatus(result.reason === 'unknown-size' ? 'The picker could not report the file size.' : 'The file exceeds 5 MiB.')
        return
      }
      if (result.status !== 'picked') {
        setStatus(result.status === 'cancelled' ? 'Selection cancelled.' : 'Attachments unavailable.')
        return
      }
      const [attachment] = result.attachments
      let bytes: Uint8Array
      try {
        if (keep) {
          setStatus('Keeping attachment…')
          const saved = await storeAttachment(attachment, {
            maxBytes: 5 * 1024 * 1024,
            signal: controller.signal,
            onProgress: ({ bytesRead }) => setStatus(`Keeping attachment… ${bytesRead} bytes copied.`),
          })
          reportStoredCopy(saved)
          return
        }
        setStatus('Reading attachment…')
        bytes = await readBytes(attachment, {
          maxBytes: 5 * 1024 * 1024,
          signal: controller.signal,
          onProgress: ({ bytesRead }) => setStatus(`Reading attachment… ${bytesRead} bytes read.`),
        })
      } finally {
        await release(attachment)
      }
      if (controller.signal.aborted) {
        setStatus('Read cancelled.')
        return
      }
      setFile({ name: attachment.name, mimeType: attachment.mimeType, media: attachment.media, bytes })
      setStatus(`Read ${attachment.name} (${bytes.length} bytes). Temporary attachment released.`)
    } catch (error) {
      if (isFileError(error) && error.code === 'E_ONYXIA_FILE_ABORTED') {
        setStatus('Attachment cancelled.')
      } else if (isFileError(error) && error.code === 'E_ONYXIA_FILE_PICK_FAILED') {
        setStatus('The file picker could not open. Try again.')
      } else if (isFileError(error) && error.code === 'E_ONYXIA_FILE_STORE_FAILED') {
        setStatus('App-private storage could not save the file.')
      } else if (isFileError(error) && error.code === 'E_ONYXIA_FILE_TOO_LARGE') {
        setStatus('The file exceeds 5 MiB.')
      } else if (isFileError(error) && error.code === 'E_ONYXIA_FILE_READ_FAILED') {
        setStatus('The attachment could not be read. Choose it again.')
      } else {
        setStatus(error instanceof Error ? error.message : String(error))
      }
    } finally {
      active.current = null
      setBusy(false)
    }
  }

  function requestDownload() {
    if (!file) return
    try {
      const result = download(suggestFileName(file.name), file.bytes, { mimeType: file.mimeType })
      setStatus(result === "requested" ? "Download requested. Check your browser downloads." : "Downloads are unavailable here.")
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    }
  }

  async function save() {
    if (!file) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setStatus('Choosing a save destination…')
    try {
      const result = await saveAs(suggestFileName(file.name), file.bytes, { signal: controller.signal, mimeType: file.mimeType })
      setStatus({ saved: 'File saved.', cancelled: 'Save cancelled.', unsupported: 'This browser cannot confirm a save. Use Download instead.' }[result])
    } catch (error) {
      if (isFileError(error) && error.code === 'E_ONYXIA_FILE_ABORTED') {
        setStatus('Save cancelled.')
      } else if (isFileError(error) && error.code === 'E_ONYXIA_FILE_SAVE_FAILED') {
        setStatus('The file could not be saved. Try again.')
      } else {
        setStatus(error instanceof Error ? error.message : String(error))
      }
    } finally {
      active.current = null
      setBusy(false)
    }
  }

  async function store() {
    if (!file) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setStatus('Keeping copy…')
    try {
      const result = await storeFile(suggestFileName(file.name), file.bytes, { mimeType: file.mimeType, media: file.media, signal: controller.signal })
      reportStoredCopy(result)
    } catch (error) {
      setStatus(isFileError(error) && error.code === 'E_ONYXIA_FILE_ABORTED'
        ? 'Storage cancelled.'
        : isFileError(error) && error.code === 'E_ONYXIA_FILE_STORE_FAILED'
          ? 'App-private storage could not save the file.'
          : error instanceof Error ? error.message : String(error))
    } finally {
      active.current = null
      setBusy(false)
    }
  }

  async function reopen(stored: StoredFile | StoredFileEntry | undefined) {
    if (!stored) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setStatus('Reopening stored copy…')
    try {
      const result = await openStoredFile(stored, { signal: controller.signal })
      if (result.status !== 'opened') {
        setStatus({ missing: 'The stored file is missing.', busy: 'The stored copy is being removed.', unsupported: 'App-private storage is unavailable.' }[result.status])
        return
      }
      try {
        const bytes = await readBytes(result.attachment, { maxBytes: 5 * 1024 * 1024, signal: controller.signal })
        setFile({
          name: result.attachment.name,
          mimeType: result.attachment.mimeType,
          media: result.attachment.media,
          bytes,
        })
        if (!('name' in stored)) {
          const { name, mimeType, media } = result.attachment
          setLastStored({ ...stored, name, mimeType, media, size: bytes.length })
        }
        setStatus(`Reopened ${result.attachment.name} (${bytes.length} bytes${result.attachment.mimeType ? `, ${result.attachment.mimeType}` : ''}).`)
      } finally {
        await release(result.attachment)
      }
    } catch (error) {
      setStatus(isFileError(error) && error.code === 'E_ONYXIA_FILE_ABORTED'
        ? 'Reopen cancelled.'
        : error instanceof Error ? error.message : String(error))
    } finally {
      active.current = null
      setBusy(false)
    }
  }

  async function listCopies() {
    setBusy(true)
    try {
      const result = await listStoredFiles()
      if (result.status === 'listed') {
        setInventory(result.files)
        const count = result.files.length
        setStatus(`Found ${count} stored ${count === 1 ? 'copy' : 'copies'}.`)
      } else {
        setStatus('Storage inventory is unavailable.')
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  async function removeCopy() {
    if (!lastStored) return
    setBusy(true)
    try {
      const result = await removeStoredFile(lastStored)
      if (result === 'removed' || result === 'missing') {
        setLastStored(undefined)
        setInventory((entries) => entries.filter(({ id, uri }) => id !== lastStored.id && uri !== lastStored.uri))
        const latest = readLastCopy()
        if (latest && (lastStored.id && latest.id ? lastStored.id === latest.id : lastStored.uri === latest.uri)) {
          One.Storage.removeItem(lastCopyKey)
        } else {
          setLastStored(latest)
        }
      }
      setStatus({ removed: 'Stored copy removed.', missing: 'The stored file is missing.', busy: 'The stored copy is still in use.', unsupported: 'App-private storage is unavailable.' }[result])
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  const recoverable = inventory.filter(({ id, uri }) => id !== lastStored?.id && uri !== lastStored?.uri)
  const explainDownload = file && capabilities?.download && !capabilities.saveAs

  return (
    <main style={{ padding: 24, paddingTop: 'calc(24px + env(safe-area-inset-top))' }}>
      <h1>File attachments</h1>
      <button type="button" disabled={busy || !capabilities?.pick} onClick={() => attach()}>Choose file</button>
      {capabilities?.pickMedia && <button type="button" disabled={busy} onClick={() => attach(false, true)}>Choose photo</button>}
      {capabilities?.storeFile && <button type="button" disabled={busy || !capabilities.pick} onClick={() => attach(true)}>Choose and keep</button>}
      <button type="button" disabled={!busy || !active.current} onClick={() => { picker.cancel(); mediaPicker.cancel(); active.current?.abort() }}>Cancel operation</button>
      {capabilities?.saveAs && <button type="button" disabled={busy || !file} onClick={save}>Save as</button>}
      {capabilities?.storeFile && <button type="button" disabled={busy || !file} onClick={store}>Keep in app</button>}
      {capabilities?.listStoredFiles && <button type="button" disabled={busy} onClick={listCopies}>List stored copies</button>}
      {capabilities?.openStoredFile && lastStored && <button type="button" disabled={busy} onClick={() => reopen(lastStored)}>Reopen last copy</button>}
      {capabilities?.openStoredFile && lastStored && <button type="button" disabled={busy} onClick={removeCopy}>Remove last copy</button>}
      {capabilities?.download && <button type="button" disabled={busy || !file} aria-describedby={explainDownload ? 'attachment-download-help' : undefined} onClick={requestDownload}>Download</button>}
      {explainDownload && <p id="attachment-download-help">Your browser chooses where downloads are saved.</p>}
      <p><Link href="/files-input">Try the controlled file input</Link></p>
      {capabilities?.attachFiles && <p><Link href="/files-drop">Try drop or file input</Link></p>}
      {file?.media?.width && file.media.height ? <p>{file.media.width} × {file.media.height} pixels</p> : null}
      <p role="status">{status}</p>
      {recoverable.length > 0 && (
        <ul aria-label="Other stored copies">
          {recoverable.map((entry) => (
            <li key={entry.id}>
              <button type="button" disabled={busy} onClick={() => reopen(entry)}>Reopen copy {entry.id}</button>
            </li>
          ))}
        </ul>
      )}
      <LocalFileDrop />
    </main>
  )
}
