import { Menu } from '../ui/menu.js'
import { type ReactNode, useState } from 'react'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { EditorFooter, EditorRow, EditorToolbar, useEdits } from '../ui/Editors.js'

import { Icon } from '../ui/Icon.js'
import { type Session, sampleElements } from '../workspace/demo.js'
import { InspectorSections } from './InspectorSections.js'

export function PreviewStyles({ session }: { session: Session }) {
  const [element, setElement] = useState(0)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)

  return (
    <div className={styles.tabGrid}>
      <EditorToolbar label="Filter properties" query={query} setQuery={setQuery} session={session}>
        <Menu.Root>
          <Menu.Trigger className={cx(styles.button, styles.iconButton)} aria-label="Pick element">
            <Icon name="pick" />
          </Menu.Trigger>
          <Menu.Popup className={styles.menu} align="end">
            {sampleElements.map((item, index) => (
              <Menu.Item
                className={styles.menuItem}
                key={item.selector}
                onClick={() => {
                  setElement(index)
                  setQuery('')
                  setExpanded(false)
                }}
              >
                {item.name} <code>{item.selector}</code>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Root>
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

function StyleProperties({
  sessionId,
  active,
  properties,
  props,
  query,
  clearFilter,
  children,
}: {
  sessionId: string
  active: boolean
  properties: Record<string, string>
  props: Record<string, string>
  query: string
  clearFilter(): void
  children: ReactNode
}) {
  const edits = useEdits(properties, sessionId)

  if (!active) {
    return null
  }

  const visible = Object.entries(edits.values).filter(([key]) =>
    key.toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <>
      <div className={cx(styles.bodyCell, styles.editorContent)}>
        {children}
        <InspectorSections
          tweaks={null}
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
              {!visible.length && <p className={styles.empty}>No properties match your filter.</p>}
            </>
          }
        />
        <AddProperty
          key={sessionId}
          properties={edits.values}
          submit={(name, value) => {
            edits.change(name, value)
            clearFilter()
          }}
        />
      </div>
      <EditorFooter {...edits} />
    </>
  )
}

function AddProperty({
  properties,
  submit,
}: {
  properties: Record<string, string>
  submit(name: string, value: string): void
}) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [value, setValue] = useState('')

  function reset() {
    setName('')
    setValue('')
    setAdding(false)
  }

  return adding ? (
    <form
      className={styles.addProperty}
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim() || !value.trim()) {
          return
        }

        submit(name.trim(), value.trim())
        reset()
      }}
    >
      <input
        className={styles.input}
        aria-label="Property name"
        placeholder="Property name"
        required
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
      />
      <input
        className={styles.input}
        aria-label="Property value"
        placeholder="Value"
        required
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
      <button
        className={cx(styles.button, styles.primary)}
        type="submit"
        disabled={!name.trim() || !value.trim()}
      >
        {Object.hasOwn(properties, name.trim()) ? 'Update' : 'Add'}
      </button>
      <button className={styles.button} type="button" onClick={reset}>
        Cancel
      </button>
    </form>
  ) : (
    <button className={styles.button} type="button" onClick={() => setAdding(true)}>
      <Icon name="plus" /> Add property
    </button>
  )
}
