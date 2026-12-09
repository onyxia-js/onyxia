import styles from '../ui/devtools.module.css'
import { Menu } from 'one/ui'
import { type ReactNode, useState } from 'react'
import {
  EditorFooter,
  EditorRow,
  EditorToolbar,
  useEdits,
} from '../ui/Editors.js'

import { Icon } from '../ui/Icon.js'
import { type Session, sampleElements } from '../workspace/demo.js'

export function PreviewStyles({ session }: { session: Session }) {
  const [element, setElement] = useState(0)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)

  return (
    <>
      <EditorToolbar
        label="Filter properties"
        query={query}
        setQuery={setQuery}
        session={session}
      >
        <Menu.Root>
          <Menu.Trigger
            className={`${styles['dt-button']} ${styles['dt-icon-button']}`}
            aria-label="Pick element"
          >
            <Icon name="pick" />
          </Menu.Trigger>
          <Menu.Popup className={styles['dt-menu']} align="end">
            {sampleElements.map((item, index) => (
              <Menu.Item
                className={styles['dt-menu-item']}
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
          properties={item.properties}
          active={index === element}
          query={query}
        >
          <div className={styles['dt-element']}>
            <button
              type="button"
              className={`${styles['dt-button']} ${styles['dt-element-summary']}`}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <span className={styles['dt-fill']}>
                <strong>{item.name}</strong>
                <code>{item.selector}</code>
              </span>
              <Icon name={expanded ? 'down' : 'right'} />
            </button>
            {expanded && (
              <div className={styles['dt-element-details']}>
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
    </>
  )
}

function StyleProperties({
  active,
  properties,
  query,
  children,
}: {
  active: boolean
  properties: Record<string, string>
  query: string
  children: ReactNode
}) {
  const edits = useEdits(properties)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [value, setValue] = useState('')

  if (!active) {
    return null
  }

  const visible = Object.entries(edits.values).filter(([key]) =>
    key.toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <>
      <div className={`${styles['dt-scroll']} ${styles['dt-editor-content']}`}>
        {children}
        <section className={styles['dt-editor-group']}>
          <h2 className={styles['dt-heading']}>Sample CSS properties</h2>
          {visible.map(([key, current]) => (
            <EditorRow
              key={key}
              name={key}
              value={current}
              dirty={edits.dirty.includes(key)}
              change={(next) => edits.change(key, String(next))}
              revert={() => {
                if (edits.saved[key] === undefined) {
                  edits.remove(key)
                } else {
                  edits.change(key, edits.saved[key])
                }
              }}
            />
          ))}
          {!visible.length && (
            <p className={styles['dt-empty']}>
              No properties match your filter.
            </p>
          )}
        </section>
        {adding ? (
          <form
            className={styles['dt-add-property']}
            onSubmit={(event) => {
              event.preventDefault()
              if (!name.trim() || !value.trim()) {
                return
              }

              edits.change(name.trim(), value.trim())
              setName('')
              setValue('')
              setAdding(false)
            }}
          >
            <input
              className={styles['dt-input']}
              aria-label="Property name"
              placeholder="Property name"
              required
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
            />
            <input
              className={styles['dt-input']}
              aria-label="Property value"
              placeholder="Value"
              required
              value={value}
              onChange={(event) => setValue(event.currentTarget.value)}
            />
            <button
              className={`${styles['dt-button']} ${styles['dt-primary']}`}
              type="submit"
            >
              Add
            </button>
            <button
              className={styles['dt-button']}
              type="button"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            className={styles['dt-button']}
            type="button"
            onClick={() => setAdding(true)}
          >
            <Icon name="plus" /> Add property
          </button>
        )}
      </div>
      <EditorFooter {...edits} />
    </>
  )
}
