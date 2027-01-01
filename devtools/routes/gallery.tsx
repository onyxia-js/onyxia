import { saveAs } from 'onyxia/files'
import { Video } from 'onyxia/video'
import { useEffect, useState } from 'react'
import { useGalleryWindow } from '../components/GalleryButton'
import styles from '../components/gallery.module.css'

const host = 'http://127.0.0.1:47831'
type Entry = {
  id: string
  group: string
  title: string
  source: string
  appearance: string
  status: string
  updated: number
  media?: string
  platform: string
  output: string
  kind: 'shot' | 'video'
}

type Catalog = { project: string; entries: Entry[] }

export default function Gallery() {
  useGalleryWindow()

  const [catalog, setCatalog] = useState<Catalog>()
  const [selection, select] = useState('')
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [exportStatus, setExportStatus] = useState('')
  const [exporting, setExporting] = useState(false)
  const entries = catalog?.entries ?? []
  const current = entries.find((entry) => entry.id === selection)

  async function load() {
    setBusy(true)
    setExportStatus('')
    setMessage('')
    try {
      const response = await fetch(host + '/')

      if (!response.ok) {
        throw Error('Gallery unavailable')
      }

      const next = (await response.json()) as Catalog

      setFilter((group) => (next.entries.some((entry) => entry.group === group) ? group : ''))
      select((id) => (next.entries.some((entry) => entry.id === id) ? id : ''))

      setCatalog(next)
    } catch {
      setMessage('Start onyxia-gallery serve in the app directory, then reload.')
    } finally {
      setBusy(false)
    }
  }

  async function exportMedia(name: string) {
    setExporting(true)
    setExportStatus('')
    try {
      const response = await fetch(host + '/' + name)

      if (!response.ok) {
        throw Error()
      }

      const result = await saveAs(name, new Uint8Array(await response.arrayBuffer()))

      setExportStatus(
        result === 'saved'
          ? 'Exported'
          : result === 'unsupported'
            ? 'Export unavailable on this device.'
            : 'Export cancelled.',
      )
    } catch {
      setExportStatus('Unable to export media.')
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const visible = current ? [current] : entries.filter((entry) => !filter || entry.group === filter)

  return (
    <main className={styles.shell}>
      <header className={styles.bar}>
        <strong className={styles.title}>{catalog?.project ?? 'Gallery'}</strong>
        {current && (
          <button
            disabled={exporting}
            onClick={() => {
              select('')
              setExportStatus('')
            }}
          >
            Back to gallery
          </button>
        )}
        {current?.media && (
          <button disabled={busy || exporting} onClick={() => void exportMedia(current.media!)}>
            {exporting ? 'Exporting…' : 'Export'}
          </button>
        )}
        <button disabled={busy || exporting} onClick={() => void load()}>
          {busy ? 'Loading…' : 'Reload'}
        </button>
      </header>
      {message && <p role="alert">{message}</p>}
      {current && exportStatus && <p role="status">{exportStatus}</p>}
      {catalog && !busy && !entries.length && <p role="status">No captures in this catalog.</p>}
      {!current && entries.length > 0 && (
        <nav className={styles.bar}>
          {['', ...new Set(entries.map((e) => e.group))].map((group) => (
            <button key={group} aria-pressed={filter === group} onClick={() => setFilter(group)}>
              {group || 'All captures'}
            </button>
          ))}
        </nav>
      )}
      <section className={styles.grid}>
        {visible.map((entry) => {
          const url = host + '/' + entry.media + '?v=' + entry.updated

          return (
            <article className={current ? styles.preview : styles.card} key={entry.id}>
              {current ? (
                <strong>{entry.title}</strong>
              ) : (
                <button onClick={() => select(entry.id)}>{entry.title}</button>
              )}
              <span className={styles.metadata}>
                {entry.kind} · {entry.platform} · {entry.appearance} · {entry.status}
              </span>
              {entry.media &&
                (entry.kind === 'video' ? (
                  <Video
                    key={url}
                    label={entry.title}
                    muted
                    src={url}
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                    surfaceStyle={{ width: '100%', aspectRatio: 1.5, maxHeight: 360 }}
                  />
                ) : (
                  <img className={styles.media} src={url} alt={entry.title} />
                ))}
              {current && (
                <p>
                  {entry.source} · {entry.id}
                  <br />
                  {entry.output}
                </p>
              )}
            </article>
          )
        })}
      </section>
    </main>
  )
}
