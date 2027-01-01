import { Switch, TextArea, type TextAreaProps } from 'onyxia/controls'
import { handleSearchKey } from './focusSearch.js'
import { PanelSearch } from './panel-search.js'
import { cx } from 'onyxia/cx'
import styles from './devtools.module.css'
import { useContext, useId, type ReactNode, type Ref, useState } from 'react'
import { Icon } from './Icon.js'

type Value = string | boolean

export function useEdits<T extends Record<string, Value>>(initial: T, sessionId: string) {
  const initialEdits = { saved: initial, values: initial, status: '' }
  const [sessions, setSessions] = useState<Record<string, typeof initialEdits>>({})
  const { saved, values, status } = sessions[sessionId] ?? initialEdits
  const dirty = Object.keys(values).filter((key) => values[key] !== saved[key])

  function update(edit: (current: typeof initialEdits) => typeof initialEdits) {
    setSessions((current) => ({
      ...current,
      [sessionId]: edit(current[sessionId] ?? initialEdits),
    }))
  }

  function change<K extends keyof T>(key: K, value: T[K]) {
    update((current) => ({
      ...current,
      values: { ...current.values, [key]: value },
      status: '',
    }))
  }

  function remove(key: keyof T) {
    update((current) => {
      const next = { ...current.values }

      delete next[key]
      return { ...current, values: next, status: '' }
    })
  }

  function revert() {
    update((current) => ({ ...current, values: current.saved, status: '' }))
  }

  function save() {
    update((current) => ({ ...current, saved: current.values, status: 'Saved in this preview' }))
  }

  return { values, saved, dirty, status, change, remove, revert, save }
}

export function PanelFilter({
  clearOnEscape = true,
  firstResult,
  label,
  query,
  setQuery,
}: {
  label: string
  query: string
  clearOnEscape?: boolean
  firstResult?: () => HTMLButtonElement | undefined
  setQuery(value: string): void
}) {
  const search = useContext(PanelSearch)

  return (
    <div className={cx(styles.inline, styles.fill)}>
      <input
        ref={search}
        className={cx(styles.input, styles.fill)}
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        onKeyDown={(event) => {
          handleSearchKey(event, query, {
            clear: clearOnEscape ? () => setQuery('') : undefined,
            firstResult,
          })
        }}
      />
      {query && (
        <button
          type="button"
          aria-label="Clear filter"
          className={cx(styles.button, styles.iconButton)}
          onClick={() => {
            setQuery('')
            search?.current?.focus()
          }}
        >
          <Icon name="clear" />
        </button>
      )}
    </div>
  )
}

export function EditorToolbar({
  label,
  query,
  setQuery,
  children,
}: {
  label: string
  query: string
  setQuery: (query: string) => void
  children?: ReactNode
}) {
  return (
    <div className={cx(styles.toolbarCell, styles.toolbar, styles.editorToolbar)}>
      <PanelFilter label={label} query={query} setQuery={setQuery} />
      {children}
    </div>
  )
}

export function GrowingText(props: TextAreaProps) {
  return (
    <TextArea
      {...props}
      className={cx(styles.input, styles.growingText)}
      classNames={{ field: styles.fill }}
      style={{ height: 'auto' }}
      rows={1}
    />
  )
}

export function EditorRow({
  name,
  inputMode,
  inputRef,
  error,
  value,
  dirty,
  change,
  revert,
}: {
  name: string
  inputMode?: 'decimal'
  inputRef?: Ref<HTMLInputElement>
  error?: string
  value: Value
  dirty: boolean
  change: (value: Value) => void
  revert: () => void
}) {
  const errorId = useId()

  return (
    <>
      <div className={cx(styles.editorRow, dirty && styles.dirty)}>
        <span className={styles.fill}>{name}</span>
        {typeof value === 'boolean' ? (
          <Switch size="small" aria-label={name} checked={value} onCheckedChange={change} />
        ) : (
          <div className={styles.editorValue}>
            {inputMode === 'decimal' ? (
              <input
                ref={inputRef}
                inputMode={inputMode}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                className={styles.input}
                aria-label={name}
                value={value}
                onChange={(event) => change(event.currentTarget.value)}
              />
            ) : (
              <GrowingText aria-label={name} value={value} onValueChange={change} />
            )}
          </div>
        )}
        <button
          className={cx(styles.button, styles.iconButton, styles.revert)}
          type="button"
          aria-label={`Revert ${name}`}
          disabled={!dirty}
          onClick={revert}
        >
          <Icon name="revert" />
        </button>
      </div>
      {error && (
        <p role="alert" id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </>
  )
}

export function EditorFooter({
  dirty,
  status,
  revert,
  save,
}: {
  dirty: string[]
  status: string
  revert: () => void
  save: () => void
}) {
  if (!dirty.length && !status) {
    return null
  }

  return (
    <footer className={cx(styles.footerCell, styles.footer)}>
      <span className={cx(styles.fill, styles.meta)} role="status" data-testid="editor-status">
        {dirty.length
          ? `${dirty.length} unsaved ${dirty.length === 1 ? 'change' : 'changes'}`
          : status}
      </span>
      {dirty.length > 0 && (
        <>
          <button className={styles.button} type="button" onClick={revert}>
            <Icon name="revert" />
            <span>Revert</span>
          </button>
          <button className={cx(styles.button, styles.primary)} type="button" onClick={save}>
            <Icon name="save" />
            <span>Save in preview</span>
          </button>
        </>
      )}
    </footer>
  )
}
