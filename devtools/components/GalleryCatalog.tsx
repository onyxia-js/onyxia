import { wordFilter } from '../dist/ui/wordFilter.js'
import { Menu } from '../dist/ui/menu.js'
import { focusSearch, handleSearchKey } from '../dist/ui/focusSearch.js'
import { type } from 'arktype'
import { useWindowSize } from 'one'
import type { JSX } from 'one/jsx-runtime'
import { Icon } from '@onyxia-js/devtools/ui'
import type { SaveResult } from 'onyxia/files'
import { Video, VideoControls } from 'onyxia/video'
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import styles from './gallery.module.css'

const entrySchema = type({
  id: 'string>0',
  group: 'string>0',
  title: 'string>0',
  source: 'string',
  appearance: 'string',
  status: "'missing' | 'ready' | 'stale'",
  updated: 'number',
  'media?': /^[\w.-]+\.(png|mp4)$/,
  platform: 'string',
  output: 'string',
  kind: "'shot' | 'video'",
})

const catalogSchema = type({ project: 'string', entries: entrySchema.array() }).narrow(
  ({ entries }) => new Set(entries.map((entry) => entry.id)).size === entries.length,
)

type Catalog = typeof catalogSchema.infer

const kindLabel = { shot: 'Screenshot', video: 'Video' }

export function GalleryCatalog({
  host,
  save,
}: {
  host: string
  save(name: string, bytes: Uint8Array): Promise<SaveResult>
}) {
  const [catalog, setCatalog] = useState<Catalog>()
  const [failedMedia, setFailedMedia] = useState(() => new Map<string, 'failed' | 'retrying'>())
  const [selection, select] = useState('')
  const [filter, setFilter] = useState('')
  const [fitWidth, setFitWidth] = useState(false)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [exportStatus, setExportStatus] = useState('')
  const [exporting, setExporting] = useState(false)
  const entries = catalog?.entries ?? []
  const current = entries.find((entry) => entry.id === selection)

  const screenshot = useRef<HTMLDivElement>(null)
  const fitButton = useRef<HTMLButtonElement>(null)
  const exportButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef<RefObject<HTMLDivElement | HTMLButtonElement | null> | null>(null)
  const back = useRef<HTMLButtonElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const grid = useRef<HTMLElement>(null)
  const firstResult = useRef<HTMLButtonElement | null>(null)
  const restoreCard = useRef('')

  const exportLabel = exporting ? 'Exporting…' : 'Export'
  const reloadLabel = busy ? 'Loading…' : 'Reload'
  const viewing = !!current
  const viewingShot =
    current?.kind === 'shot' && current.media && captureStatus(current) !== 'unavailable'

  useEffect(() => {
    if (viewing) {
      back.current?.focus()
    } else if (restoreCard.current) {
      // A recovered capture can leave the filtered grid before its card mounts.
      restoreCard.current = ''
      searchInput.current?.focus()
    }
  }, [viewing])

  useEffect(() => {
    // Fit width and Export can disappear when moving to a missing capture.
    const previous = restoreFocus.current

    if (previous) {
      restoreFocus.current = null

      const target = previous.current ?? back.current

      target?.focus()
    }
  }, [selection])

  useLayoutEffect(() => {
    if (grid.current) {
      grid.current.scrollTop = 0
    }
  }, [query, filter])

  function openCapture(id: string) {
    setFitWidth(false)
    select(id)
  }

  function returnToGallery() {
    restoreCard.current = selection
    select('')
    setExportStatus('')
  }

  function clearSearch() {
    setQuery('')
    searchInput.current?.focus()
  }

  async function load() {
    setBusy(true)
    setExportStatus('')
    setMessage('')
    try {
      const response = await fetch(host + '/')

      if (!response.ok) {
        throw Error('Gallery unavailable')
      }

      const next: unknown = await response.json()

      if (!catalogSchema.allows(next)) {
        setMessage('Invalid catalog. Restart onyxia-gallery serve and reload.')
        return
      }

      // Recipe IDs are only unique within the project that served them.
      if (catalog && catalog.project !== next.project) {
        setFilter('')
        select('')
        setQuery('')
      } else {
        setFilter((group) => (next.entries.some((entry) => entry.group === group) ? group : ''))
        select((id) => (next.entries.some((entry) => entry.id === id) ? id : ''))
      }

      // Keep broken screenshots in filtered results until the image actually loads.
      // Videos retain their player and retry through its controls.
      setFailedMedia((previous) => {
        const failures = new Map<string, 'failed' | 'retrying'>()

        if (catalog?.project === next.project) {
          for (const entry of next.entries) {
            const url = mediaURL(entry)

            if (previous.has(url)) {
              failures.set(url, entry.kind === 'shot' ? 'retrying' : 'failed')
            }
          }
        }

        return failures
      })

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

  function mediaURL(entry: typeof entrySchema.infer) {
    return host + '/' + entry.media + '?v=' + entry.updated
  }

  function reportFailure(url: string) {
    setFailedMedia((previous) => new Map(previous).set(url, 'failed'))
  }

  function reportReady(url: string) {
    setFailedMedia((previous) => {
      if (!previous.has(url)) {
        return previous
      }

      const next = new Map(previous)

      next.delete(url)
      return next
    })
  }

  // Keep search in sync with files that vanished after discovery.
  function captureStatus(entry: typeof entrySchema.infer) {
    return failedMedia.has(mediaURL(entry)) ? 'unavailable' : entry.status
  }

  const matchesQuery = wordFilter(query)
  const titles = new Map<string, number>()
  const { width } = useWindowSize()
  const groups = new Set<string>()

  for (const entry of entries) {
    groups.add(entry.group)
    titles.set(entry.title, (titles.get(entry.title) ?? 0) + 1)
  }

  // Estimate a single row at the toolbar font size, including button padding and gaps.
  const groupOptions = ['', ...groups]
  const groupWidth = groupOptions.reduce(
    (total, group) => total + 24 + 7 * (group || 'All captures').length,
    0,
  )

  const compactGroups = groups.size > 3 || groupWidth > width - 40

  const matches = entries.filter((entry) => {
    if (filter && entry.group !== filter) {
      return false
    }

    return matchesQuery(
      entry.title,
      entry.group,
      entry.id,
      entry.source,
      entry.output,
      captureStatus(entry),
      // A ready/stale filter must also mount the image so its retry can finish.
      failedMedia.get(mediaURL(entry)) === 'retrying' ? entry.status : '',
      kindLabel[entry.kind],
      entry.platform,
      entry.appearance,
    )
  })

  const visible = current ? [current] : matches
  const index = matches.findIndex((entry) => entry.id === selection)
  const canBrowse = index >= 0 && matches.length > 1

  const navigationEnabled = canBrowse && !exporting && !busy

  function move(offset: number) {
    if (!navigationEnabled) {
      return
    }

    setExportStatus('')
    select(matches[(index + offset + matches.length) % matches.length].id)
  }

  const browse: NonNullable<JSX.IntrinsicElements['main']['onKeyDown']> = (event) => {
    if (
      !navigationEnabled ||
      event.nativeEvent.isComposing ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return
    }

    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      restoreFocus.current =
        [screenshot, fitButton, exportButton].find((ref) => ref.current === event.target) ?? null

      move(event.key === 'ArrowLeft' ? -1 : 1)
    }
  }

  return (
    <main
      className={styles.shell}
      data-catalog={!current ? 'true' : undefined}
      data-fit-shot={viewingShot ? 'true' : undefined}
      onKeyDown={(event) => {
        focusSearch(event, searchInput.current)
        if (
          event.key === 'Escape' &&
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing &&
          current &&
          !exporting
        ) {
          event.preventDefault()
          returnToGallery()
        }
      }}
    >
      <header className={styles.bar} onKeyDown={browse}>
        <div className={styles.project} data-grid={!current && entries.length ? 'true' : undefined}>
          <strong className={styles.title}>{catalog?.project ?? 'Gallery'}</strong>
          {!current && entries.length > 0 && (
            <span className={styles.metadata} role="status">
              {visible.length === entries.length
                ? entries.length === 1
                  ? '1 capture'
                  : entries.length + ' captures'
                : visible.length + ' of ' + entries.length}
            </span>
          )}
        </div>
        {!current && entries.length > 0 && (
          <>
            <input
              className={styles.search}
              ref={searchInput}
              onKeyDown={(event) => {
                const first = matches[0]

                handleSearchKey(event, query, {
                  clear: clearSearch,
                  openFirst: first && !busy ? () => openCapture(first.id) : undefined,
                  firstResult: () => (busy ? null : firstResult.current),
                })
              }}
              aria-label="Search captures"
              placeholder="Search captures"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
            {query && (
              <button className={styles.iconButton} onClick={clearSearch} aria-label="Clear search">
                <Icon name="close" size={16} />
              </button>
            )}
          </>
        )}
        {current && (
          <button
            className={styles.responsiveButton}
            aria-label="Back to gallery"
            ref={back}
            disabled={exporting}
            onClick={returnToGallery}
          >
            <Icon name="grid" />
            <span>Back to gallery</span>
          </button>
        )}
        {canBrowse && (
          <>
            <button
              className={styles.iconButton}
              aria-label="Previous capture"
              disabled={busy || exporting}
              onClick={() => move(-1)}
            >
              <Icon name="left" />
            </button>
            <button
              className={styles.iconButton}
              aria-label="Next capture"
              disabled={busy || exporting}
              onClick={() => move(1)}
            >
              <Icon name="right" />
            </button>
          </>
        )}
        {viewingShot && (
          <button
            className={styles.iconButton}
            ref={fitButton}
            aria-label="Fit width"
            aria-pressed={fitWidth}
            onClick={() => setFitWidth(!fitWidth)}
          >
            <Icon name="fitWidth" />
          </button>
        )}
        {current?.media && (
          <button
            className={styles.responsiveButton}
            ref={exportButton}
            aria-label={exportLabel}
            disabled={busy}
            aria-disabled={exporting || undefined}
            onClick={exporting ? undefined : () => void exportMedia(current.media!)}
          >
            <Icon name={exporting ? 'clock' : 'download'} />
            <span>{exportLabel}</span>
          </button>
        )}
        <button
          className={styles.responsiveButton}
          aria-label={reloadLabel}
          disabled={exporting}
          aria-disabled={busy || undefined}
          onClick={busy ? undefined : () => void load()}
        >
          <Icon name={busy ? 'clock' : 'refresh'} />
          <span>{reloadLabel}</span>
        </button>
      </header>
      {message && <p role="alert">{message}</p>}
      {current && exportStatus && <p role="status">{exportStatus}</p>}
      {catalog && !busy && !entries.length && <p role="status">No captures in this catalog.</p>}
      {!current && groups.size > 1 && (
        <nav className={styles.bar}>
          {compactGroups ? (
            <Menu
              align="start"
              label={'Capture group, ' + (filter || 'All captures')}
              actions={groupOptions.map((group) => ({
                id: group,
                label: group || 'All captures',
                current: group === filter,
                run: () => setFilter(group),
              }))}
            >
              <span className={styles.groupName}>{filter || 'All captures'}</span>
              <Icon name="down" />
            </Menu>
          ) : (
            groupOptions.map((group) => (
              <button key={group} aria-pressed={filter === group} onClick={() => setFilter(group)}>
                {group || 'All captures'}
              </button>
            ))
          )}
        </nav>
      )}
      {!busy && entries.length > 0 && !visible.length && <p role="status">No matching captures.</p>}
      <section ref={grid} className={styles.grid} key={catalog?.project}>
        {visible.map((entry) => {
          const url = mediaURL(entry)

          const status = captureStatus(entry)
          const repeated = titles.get(entry.title) !== 1
          const badge = status !== 'ready' && status !== 'unavailable' && (
            <span className={styles.status} data-status={status}>
              {status}
            </span>
          )

          const missing = !entry.media && (
            <span className={styles.missing}>
              <strong>Expected file</strong>
              <code>{entry.output}</code>
            </span>
          )

          const shot =
            entry.kind === 'shot' &&
            entry.media &&
            (failedMedia.get(url) === 'failed' ? (
              <span className={styles.missing} role="status">
                <strong>Screenshot unavailable</strong>
                {current && (
                  <button
                    type="button"
                    disabled={busy || exporting}
                    onClick={() => {
                      back.current?.focus()
                      void load()
                    }}
                  >
                    <Icon name="refresh" /> Retry
                  </button>
                )}
              </span>
            ) : (
              <img
                className={styles.media}
                src={url}
                alt={entry.title}
                onError={() => reportFailure(url)}
                onLoad={() => reportReady(url)}
              />
            ))

          return (
            <article className={current ? styles.preview : styles.card} key={entry.id}>
              {current ? (
                <>
                  <CaptureHeading entry={entry} badge={badge} />
                  {viewingShot ? (
                    <div
                      ref={screenshot}
                      onKeyDown={browse}
                      className={styles.shotViewport}
                      data-fit-width={fitWidth ? 'true' : undefined}
                      tabIndex={fitWidth ? 0 : undefined}
                      aria-label="Screenshot"
                      role="region"
                    >
                      {shot}
                    </div>
                  ) : (
                    shot
                  )}
                  {missing}
                </>
              ) : (
                <button
                  type="button"
                  className={styles.openCapture}
                  ref={(button) => {
                    if (entry === matches[0]) {
                      firstResult.current = button
                    }

                    if (button && restoreCard.current === entry.id) {
                      restoreCard.current = ''
                      button.focus()
                    }
                  }}
                  aria-label={repeated ? entry.title + ', ' + entry.id : entry.title}
                  onClick={() => openCapture(entry.id)}
                >
                  <span className={styles.cardTitle}>
                    <strong>{entry.title}</strong>
                    {badge}
                    <Icon name="right" />
                  </span>
                  {repeated && <code className={styles.identifier}>{entry.id}</code>}
                  {shot}
                </button>
              )}
              {entry.media && entry.kind === 'video' && (
                <CaptureVideo
                  key={url}
                  unavailable={status === 'unavailable'}
                  url={url}
                  title={entry.title}
                  onError={() => reportFailure(url)}
                  onReady={() => reportReady(url)}
                />
              )}
            </article>
          )
        })}
      </section>
    </main>
  )
}

function CaptureHeading({ entry, badge }: { entry: typeof entrySchema.infer; badge: ReactNode }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <>
      <div className={styles.cardTitle}>
        <strong>{entry.title}</strong>
        {badge}
        <button
          type="button"
          aria-label="Capture details"
          aria-expanded={expanded}
          className={styles.detailsButton}
          onClick={() => setExpanded(!expanded)}
        >
          <Icon name="info" />
        </button>
      </div>
      {expanded && (
        <div className={styles.details}>
          <span>
            {kindLabel[entry.kind]} · {entry.platform} · {entry.appearance}
          </span>
          <div>
            <span>Recipe</span>
            <code>{entry.id}</code>
          </div>
          <div>
            <span>Source</span>
            <code>{entry.source}</code>
          </div>
          {entry.media && (
            <div>
              <span>Output</span>
              <code>{entry.output}</code>
            </div>
          )}
        </div>
      )}
    </>
  )
}

function CaptureVideo({
  unavailable,
  url,
  title,
  onError,
  onReady,
}: {
  unavailable: boolean
  url: string
  title: string
  onError(): void
  onReady(): void
}) {
  const [muted, setMuted] = useState(true)

  return (
    <Video
      label={title}
      onError={onError}
      onReady={onReady}
      muted={muted}
      onMutedChange={setMuted}
      src={url}
      controls={(player) => (
        <VideoControls
          player={player}
          className={unavailable ? styles.failedTransport : styles.transport}
          icons={{
            play: <Icon name="play" size={18} />,
            pause: <Icon name="pause" size={18} />,
            back: <Icon name="backFive" size={18} />,
            forward: <Icon name="forwardFive" size={18} />,
            mute: <Icon name="volume" size={17} />,
            muted: <Icon name="muted" size={17} />,
            retry: (
              <>
                <Icon name="refresh" /> Retry
              </>
            ),
          }}
        />
      )}
      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
      surfaceStyle={
        unavailable ? { height: 0 } : { width: '100%', aspectRatio: 1.5, maxHeight: 360 }
      }
    />
  )
}
