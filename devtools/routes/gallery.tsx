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
  error?: string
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
  const entries = catalog?.entries ?? []
  const current = entries.find((entry) => entry.id === selection)

  async function load(capture?: string, action = 'capture') {
    setBusy(true)
    setMessage('')
    try {
      if (capture) {
        const response = await fetch(host + '/' + capture, {
          method: 'POST',
          headers: { 'X-Gallery': action },
        })

        if (!response.ok) {
          throw Error('Capture failed. Check the gallery runner.')
        }
      }

      const response = await fetch(host + '/')

      if (!response.ok) {
        throw Error('Gallery unavailable')
      }

      setCatalog((await response.json()) as Catalog)
    } catch {
      setMessage('Check the runner. Start onyxia-gallery serve in the app directory, then reload.')
    } finally {
      setBusy(false)
    }
  }

  async function exportMedia(name: string) {
    try {
      const response = await fetch(host + '/' + name)

      if (!response.ok) {
        throw Error()
      }

      await saveAs(name, new Uint8Array(await response.arrayBuffer()))
    } catch {
      setMessage('Unable to export media.')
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
        {current && <button onClick={() => select('')}>Back to gallery</button>}
        {current && (
          <button disabled={busy} onClick={() => void load(current.id, 'open')}>
            Open in app
          </button>
        )}
        {current?.media && <button onClick={() => void exportMedia(current.media!)}>Export</button>}
        <button disabled={busy} onClick={() => void load()}>
          Reload
        </button>
        <button disabled={busy || !entries.length} onClick={() => void load(current?.id ?? 'all')}>
          {busy ? 'Working…' : current ? 'Regenerate' : 'Refresh all'}
        </button>
      </header>
      {message && <p role="alert">{message}</p>}
      {!current && (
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
              {entry.media &&
                (entry.kind === 'video' ? (
                  <Video
                    key={url}
                    label={entry.title}
                    muted
                    src={url}
                    surfaceStyle={{ aspectRatio: 1.5 }}
                  />
                ) : (
                  <img className={styles.media} src={url} alt={entry.title} />
                ))}
              <button onClick={() => select(entry.id)}>{entry.title}</button>
              <span>
                {entry.kind} · Web · {entry.appearance} · {entry.status}
              </span>
              {entry.error && <p role="alert">{entry.error}</p>}
              {current && (
                <p>
                  {entry.source} · {entry.id}
                </p>
              )}
            </article>
          )
        })}
      </section>
    </main>
  )
}
