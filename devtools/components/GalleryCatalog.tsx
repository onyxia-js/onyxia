import type { SaveResult } from 'onyxia/files'
import { Video } from 'onyxia/video'
import { useEffect, useState } from 'react'
import styles from './gallery.module.css'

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

export function GalleryCatalog({
  host,
  save,
}: {
  host: string
  save(name: string, bytes: Uint8Array): Promise<SaveResult>
}) {
  const [catalog, setCatalog] = useState<Catalog>()
  const [selection, select] = useState('')
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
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

      const result = await save(name, new Uint8Array(await response.arrayBuffer()))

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

  const search = query.trim().toLowerCase()
  const titles = new Map<string, number>()

  for (const entry of entries) {
    titles.set(entry.title, (titles.get(entry.title) ?? 0) + 1)
  }

  const visible = current
    ? [current]
    : entries.filter((entry) => {
        if (filter && entry.group !== filter) {
          return false
        }

        return (
          !search ||
          [entry.title, entry.id, entry.source, entry.status, entry.kind].some((field) =>
            field.toLowerCase().includes(search),
          )
        )
      })

  return (
    <main className={styles.shell}>
      <header className={styles.bar}>
        <strong className={styles.title}>{catalog?.project ?? 'Gallery'}</strong>
        {!current && entries.length > 0 && (
          <>
            <input
              className={styles.search}
              aria-label="Search captures"
              placeholder="Search captures"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
            {query && <button onClick={() => setQuery('')}>Clear search</button>}
          </>
        )}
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
      {!busy && entries.length > 0 && !visible.length && <p role="status">No matching captures.</p>}
      <section className={styles.grid}>
        {visible.map((entry) => {
          const url = host + '/' + entry.media + '?v=' + entry.updated

          return (
            <article className={current ? styles.preview : styles.card} key={entry.id}>
              {current ? (
                <strong>{entry.title}</strong>
              ) : (
                <button
                  aria-label={
                    titles.get(entry.title) === 1 ? entry.title : entry.title + ', ' + entry.id
                  }
                  onClick={() => select(entry.id)}
                >
                  {entry.title}
                </button>
              )}
              {!current && <code className={styles.identifier}>{entry.id}</code>}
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
                  <code>{entry.output}</code>
                </p>
              )}
            </article>
          )
        })}
      </section>
    </main>
  )
}
