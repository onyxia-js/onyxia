import { isCommandShortcut } from '../ui/focusSearch.js'
import { wordFilter } from '../ui/wordFilter.js'
import { PanelSearch } from '../ui/panel-search.js'
import { cx } from 'onyxia/cx'
import { useCopyFeedback } from '../ui/useCopyFeedback.js'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'
import type { LogRecord } from '../protocol.js'
import styles from '../ui/devtools.module.css'
import { Icon } from '../ui/Icon.js'

const logLevelClasses = {
  info: styles.logInfo,
  warn: styles.logWarn,
  error: styles.logError,
}

function displayTime(at: string) {
  return at.length === 24 ? at.slice(11, 19) : at
}

function rowIndex(key: string, index: number, last: number) {
  switch (key) {
    case 'Home':
      return 0
    case 'End':
      return last
    case 'ArrowUp':
      return Math.max(0, index - 1)
    case 'ArrowDown':
      return Math.min(last, index + 1)
  }
}

export function LogsPanel({
  active,
  logs,
  clear,
}: {
  active: boolean
  logs: readonly LogRecord[]
  clear?: () => void
}) {
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<{ anchor: number; end: number }>()
  const [cursor, setCursor] = useState<number>()
  const [following, setFollowing] = useState(true)
  const scroll = useRef<HTMLDivElement>(null)
  const search = useContext(PanelSearch)
  const rows = useRef(new Map<number, HTMLButtonElement>())
  const contextRow = useRef<HTMLButtonElement>(null)
  const filter = query.trim()
  const matches = wordFilter(filter)
  const visible = logs.filter((record) =>
    matches(displayTime(record.at), record.level, record.line),
  )

  // One tab stop for the list. Escape can clear selection without moving the cursor.
  const tabStop = visible.some(({ id }) => id === cursor)
    ? cursor
    : (filter ? visible[0] : visible.at(-1))?.id

  const selected = selection
    ? visible.filter(
        ({ id }) =>
          id >= Math.min(selection.anchor, selection.end) &&
          id <= Math.max(selection.anchor, selection.end),
      )
    : []

  // The live buffer can evict selected records without changing the selection endpoints.
  const count = selected.length
  // Once the entire selection expires, extending it must not select unrelated arrivals.
  const anchor = count ? selection?.anchor : undefined
  const copyScope = useMemo(() => ({ selection, count }), [selection, count])
  const { copy: copyText, copied } = useCopyFeedback(copyScope)
  const match = selected.length === 1 ? selected[0] : visible.length === 1 ? visible[0] : undefined
  const matchIndex = match ? visible.indexOf(match) : -1
  const selectedIds = new Set(selected.map(({ id }) => id))

  function changeQuery(next: string) {
    setQuery(next)
    setCursor(undefined)
    setSelection(undefined)
  }

  function showContext(id: number, row: HTMLButtonElement | null) {
    contextRow.current = row
    setFollowing(false)
    setSelection({ anchor: id, end: id })
    setQuery('')
  }

  function moveMatch(direction: 1 | -1) {
    const from = matchIndex < 0 && direction < 0 ? 0 : matchIndex
    const { id } = visible[(from + direction + visible.length) % visible.length]

    setCursor(id)
    setSelection({ anchor: id, end: id })
  }

  useLayoutEffect(() => {
    if (filter && selection) {
      rows.current.get(selection.end)?.scrollIntoView({ block: 'nearest' })
    }
  }, [filter, selection])

  function jumpToLatest() {
    const last = visible.at(-1)

    if (last) {
      rows.current.get(last.id)?.focus()
    }

    if (scroll.current) {
      scroll.current.scrollTop = scroll.current.scrollHeight
    }

    setFollowing(true)
  }

  useLayoutEffect(() => {
    contextRow.current?.focus()
    contextRow.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
    contextRow.current = null
  }, [filter])

  // New logs trigger auto-scroll.
  useEffect(() => {
    if (active && following && !filter && scroll.current) {
      scroll.current.scrollTop = scroll.current.scrollHeight
    }
  }, [active, following, filter, logs])

  async function copy() {
    const text = selected
      .map(({ at, level, line }) => `${at} ${level.toUpperCase()} ${line}`)
      .join('\n')

    await copyText(text)
  }

  return (
    <section
      className={styles.tabGrid}
      aria-label="Log viewer"
      onKeyDown={(event) => {
        if (event.target === search?.current) {
          if (
            !filter ||
            !visible.length ||
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            event.shiftKey
          ) {
            return
          }

          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            moveMatch(event.key === 'ArrowDown' ? 1 : -1)
          } else if (event.key === 'Enter' && match) {
            event.preventDefault()
            showContext(match.id, rows.current.get(match.id) ?? null)
          }

          return
        }

        if (!isCommandShortcut(event)) {
          return
        }

        const key = event.key.toLowerCase()

        if (key === 'a') {
          event.preventDefault()

          const first = visible[0]
          const last = visible.at(-1)

          setSelection(first && last ? { anchor: first.id, end: last.id } : undefined)
        }

        if (key === 'c' && selected.length) {
          event.preventDefault()
          void copy()
        }
      }}
    >
      <LogToolbar
        searchRef={search}
        query={query}
        selectedCount={selected.length}
        copied={copied === true}
        copy={copy}
        changeQuery={changeQuery}
        clear={
          clear &&
          (() => {
            clear()
            setCursor(undefined)
            setSelection(undefined)
            setFollowing(true)
          })
        }
      />
      {copied === false && (
        <p role="status" className={cx(styles.noticeCell, styles.status)}>
          Could not copy logs
        </p>
      )}
      <div
        className={cx(styles.bodyCell, styles.content)}
        ref={scroll}
        onScroll={(event) => {
          if (!filter && active) {
            const viewport = event.currentTarget

            setFollowing(viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop < 2)
          }
        }}
      >
        {visible.length ? (
          visible.map((record, index) => (
            <button
              key={record.id}
              ref={(row) => {
                if (row) {
                  rows.current.set(record.id, row)
                } else {
                  rows.current.delete(record.id)
                }
              }}
              type="button"
              className={cx(styles.log, logLevelClasses[record.level])}
              aria-label={`${record.at} ${record.level}: ${record.line}`}
              aria-pressed={selectedIds.has(record.id)}
              tabIndex={record.id === tabStop ? 0 : -1}
              onFocus={() => setCursor(record.id)}
              onKeyDown={(event) => {
                if (
                  event.defaultPrevented ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.altKey ||
                  event.nativeEvent.isComposing
                ) {
                  return
                }

                if (event.key === 'Escape' && count) {
                  event.preventDefault()
                  setSelection(undefined)
                  return
                }

                const next = rowIndex(event.key, index, visible.length - 1)

                if (next !== undefined) {
                  const target = visible[next]

                  event.preventDefault()
                  setSelection({
                    anchor: event.shiftKey ? (anchor ?? record.id) : target.id,
                    end: target.id,
                  })

                  rows.current.get(target.id)?.focus()
                }
              }}
              onDoubleClick={(event) => {
                if (filter) {
                  showContext(record.id, event.currentTarget)
                }
              }}
              onClick={(event) => {
                setSelection({
                  anchor: event.shiftKey ? (anchor ?? record.id) : record.id,
                  end: record.id,
                })
              }}
            >
              <time>{displayTime(record.at)}</time>
              <Icon name={record.level} />
              <span>{record.line}</span>
            </button>
          ))
        ) : (
          <p className={styles.empty}>
            {filter ? 'No matching log records.' : 'No log records yet.'}
          </p>
        )}
      </div>
      {filter ? (
        <div className={cx(styles.footerCell, styles.status, styles.inline)}>
          <span role="status" className={styles.fill}>
            {match && visible.length > 1
              ? `${matchIndex + 1} of ${visible.length}`
              : `${visible.length} ${visible.length === 1 ? 'match' : 'matches'}`}
          </span>
          {match && (
            <button
              className={cx(styles.button, styles.primary)}
              type="button"
              onClick={() => showContext(match.id, rows.current.get(match.id) ?? null)}
            >
              <Icon name="pick" />
              <span>Show in context</span>
            </button>
          )}
          <button
            className={styles.button}
            type="button"
            onClick={() => {
              changeQuery('')
              search?.current?.focus()
            }}
          >
            <Icon name="close" />
            <span>Clear filter</span>
          </button>
        </div>
      ) : null}
      {!following && !filter && visible.length > 0 && (
        <button
          type="button"
          aria-label="Jump to latest logs"
          className={cx(styles.button, styles.primary, styles.jump)}
          onClick={jumpToLatest}
        >
          <Icon name="latest" />
        </button>
      )}
    </section>
  )
}

function LogToolbar({
  searchRef,
  query,
  changeQuery,
  selectedCount,
  copied,
  copy,
  clear,
}: {
  searchRef: Ref<HTMLInputElement>
  query: string
  changeQuery(query: string): void
  selectedCount: number
  copied: boolean
  copy(): Promise<void>
  clear?: () => void
}) {
  const copyLabel = `Copy ${selectedCount} ${selectedCount === 1 ? 'row' : 'rows'}`

  return (
    <div className={cx(styles.toolbarCell, styles.toolbar)}>
      <input
        ref={searchRef}
        className={cx(styles.input, styles.fill)}
        aria-label="Find in logs"
        placeholder="Find in logs"
        value={query}
        onChange={(event) => changeQuery(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (!event.nativeEvent.isComposing && event.key === 'Escape' && query) {
            event.preventDefault()
            changeQuery('')
          }
        }}
      />
      {selectedCount > 0 && (
        <button
          className={cx(styles.button, styles.copyHint)}
          type="button"
          aria-label={copyLabel}
          onClick={copy}
        >
          <Icon name={copied ? 'check' : 'copy'} />
          <span role="status">{copied ? 'Copied' : copyLabel}</span>
        </button>
      )}
      {!query.trim() && (
        <button
          className={cx(styles.button, styles.copyHint, styles.clearLogs)}
          type="button"
          aria-label="Clear logs"
          disabled={!clear}
          onClick={clear}
        >
          <Icon name="clear" />
          <span>Clear logs</span>
        </button>
      )}
    </div>
  )
}
