import { wordFilter } from '../ui/wordFilter.js'
import { Menu } from '../ui/menu.js'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { EditorFooter, EditorRow, EditorToolbar, GrowingText, useEdits } from '../ui/Editors.js'

import { Icon } from '../ui/Icon.js'
import { type Session, sampleElements } from '../workspace/demo.js'
import { InspectorSections } from './InspectorSections.js'

export function PreviewStyles({ session }: { session: Session }) {
  const [element, setElement] = useState(0)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)

  return (
    <div className={styles.tabGrid}>
      <EditorToolbar label="Filter properties" query={query} setQuery={setQuery}>
        <Menu
          label="Pick element"
          compact
          actions={sampleElements.map((item, index) => ({
            id: item.selector,
            label: item.name + ' ' + item.selector,
            current: index === element,
            content: (
              <>
                {item.name} <code>{item.selector}</code>
              </>
            ),
            run: () => {
              setElement(index)
              setQuery('')
              setExpanded(false)
            },
          }))}
        >
          <Icon name="pick" />
        </Menu>
      </EditorToolbar>
      {sampleElements.map((item, index) => (
        <StyleProperties
          key={item.selector}
          sessionId={session.id}
          properties={item.properties}
          props={item.props}
          active={index === element}
          query={query}
          clearFilter={() => setQuery('')}
        >
          <div className={styles.element}>
            <button
              type="button"
              className={cx(styles.button, styles.elementSummary)}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <span className={styles.fill}>
                <strong>{item.name}</strong>
                <code>{item.selector}</code>
              </span>
              <Icon name={expanded ? 'down' : 'right'} />
            </button>
            {expanded && (
              <div className={styles.elementDetails}>
                <div>
                  Classes <code>{item.classes}</code>
                </div>
                <div>
                  Path <code>{item.path}</code>
                </div>
              </div>
            )}
          </div>
        </StyleProperties>
      ))}
    </div>
  )
}

type PropertyDraft = { name: string; value: string }

function StyleProperties({
  sessionId,
  active,
  properties,
  props,
  query,
  clearFilter,
  children,
}: {
  sessionId: Session['id']
  active: boolean
  properties: Record<string, string>
  props: Record<string, string>
  query: string
  clearFilter(): void
  children: ReactNode
}) {
  const edits = useEdits(properties, sessionId)
  const filter = query.trim()
  const [search, setSearch] = useState({ filter, sessionId, values: edits.values })

  // Keep rows stable while typing over a value that matched the search.
  if (search.filter !== filter || search.sessionId !== sessionId) {
    setSearch({ filter, sessionId, values: edits.values })
  }

  const [drafts, setDrafts] = useState<Partial<Record<Session['id'], PropertyDraft>>>({})
  const draft = drafts[sessionId]
  const addButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (restoreFocus.current) {
      restoreFocus.current = false
      addButton.current?.focus()
    }
  }, [draft])

  function setDraft(next?: PropertyDraft) {
    restoreFocus.current = !next
    setDrafts((current) => ({ ...current, [sessionId]: next }))
  }

  if (!active) {
    return null
  }

  const matches = wordFilter(filter)
  const visible = Object.entries(edits.values).filter(([key]) =>
    matches(key, search.values[key] ?? ''),
  )

  return (
    <>
      <div className={cx(styles.bodyCell, styles.editorContent)}>
        {children}
        <InspectorSections
          stylesOnly={Boolean(filter)}
          props={props}
          styles={
            <>
              {visible.map(([key, current]) => (
                <EditorRow
                  key={key}
                  name={key}
                  value={current}
                  dirty={edits.dirty.includes(key)}
                  change={(next) => edits.change(key, String(next))}
                  revert={() => {
                    if (!Object.hasOwn(edits.saved, key)) {
                      edits.remove(key)
                    } else {
                      edits.change(key, edits.saved[key])
                    }
                  }}
                />
              ))}
              {!visible.length && (
                <p role="status" className={styles.empty}>
                  No properties match your filter.
                </p>
              )}
            </>
          }
        />
        {draft ? (
          <AddProperty
            key={sessionId}
            properties={edits.values}
            draft={draft}
            setDraft={setDraft}
            submit={(name, value) => {
              edits.change(name, value)
              setDraft()
              clearFilter()
            }}
          />
        ) : (
          <button
            ref={addButton}
            className={styles.button}
            type="button"
            onClick={() => setDraft({ name: '', value: '' })}
          >
            <Icon name="plus" /> Add property
          </button>
        )}
      </div>
      {draft && edits.dirty.length > 0 && (
        <footer className={cx(styles.footerCell, styles.footer)} role="status">
          Finish or cancel this property before saving.
        </footer>
      )}
      {!draft && <EditorFooter {...edits} />}
    </>
  )
}

function AddProperty({
  properties,
  draft,
  setDraft,
  submit,
}: {
  properties: Record<string, string>
  draft: PropertyDraft
  setDraft(next?: PropertyDraft): void
  submit(name: string, value: string): void
}) {
  const form = useRef<HTMLFormElement>(null)
  const nameField = useRef<HTMLInputElement>(null)
  const valueField = useRef<HTMLTextAreaElement>(null)
  const trimmed = draft.name.trim()
  // CSS property names are ASCII case-insensitive, except for custom properties.
  const name = trimmed.startsWith('--')
    ? trimmed
    : trimmed.replace(/[A-Z]/g, (letter) => letter.toLowerCase())

  const value = draft.value.trim()
  const exists = Object.hasOwn(properties, name)

  function apply() {
    if (!name) {
      nameField.current?.focus()
    } else if (!value) {
      valueField.current?.focus()
    } else {
      submit(name, value)
    }
  }

  useEffect(() => {
    nameField.current?.focus()
    form.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <form
      ref={form}
      className={styles.addProperty}
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.nativeEvent.isComposing) {
          return
        }

        if (event.key === 'Escape') {
          event.preventDefault()
          setDraft()
        } else if (
          event.key === 'Enter' &&
          !event.shiftKey &&
          (event.target === nameField.current || event.target === valueField.current)
        ) {
          event.preventDefault()
          apply()
        }
      }}
      onSubmit={(event) => {
        event.preventDefault()
        apply()
      }}
    >
      <input
        ref={nameField}
        className={styles.input}
        aria-label="Property name"
        placeholder="Property name"
        required
        value={draft.name}
        onChange={(event) => setDraft({ ...draft, name: event.currentTarget.value })}
      />
      <GrowingText
        ref={valueField}
        aria-label="Property value"
        placeholder={exists ? properties[name] : 'Value'}
        required
        value={draft.value}
        onValueChange={(value) => setDraft({ ...draft, value })}
      />
      <button
        className={cx(styles.button, styles.primary)}
        type="submit"
        disabled={!name || !value}
      >
        <Icon name={exists ? 'check' : 'plus'} />
        {exists ? 'Update' : 'Add'}
      </button>
      <button className={styles.button} type="button" onClick={() => setDraft()}>
        <Icon name="close" />
        <span>Cancel</span>
      </button>
    </form>
  )
}
