import { parseTweakNumber } from './tweak-number.js'
import { ColorTweak } from './ColorTweak.js'
import { wordFilter } from '../ui/wordFilter.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { useEffect, useRef, useState } from 'react'
import { EditorFooter, EditorRow, EditorToolbar, useEdits } from '../ui/Editors.js'

import { Icon } from '../ui/Icon.js'

import { type Session, tweakDefaults } from './demo.js'

const tweakGroups = [
  { title: 'Framework', keys: ['Slow animations'] },
  {
    title: 'Appearance',
    keys: ['Card spacing', 'Corner radius', 'Accent color'],
  },
  { title: 'Debug', keys: ['Show layout guides'] },
] as const

const dimensions = ['Card spacing', 'Corner radius'] as const

function dimensionError(value: string | boolean) {
  return parseTweakNumber(String(value), { type: 'number', min: 0 }).error
}

export function TweaksPanel({ session }: { session: Session }) {
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<string[]>([])
  const edits = useEdits<Record<keyof typeof tweakDefaults, string | boolean>>(
    tweakDefaults,
    session.id,
  )

  const [issue, setIssue] = useState<{ session: string; key: string }>()
  const invalidField = useRef<HTMLInputElement>(null)
  const filter = query.trim()
  const matches = wordFilter(filter)
  const groups = tweakGroups
    .map(({ title, keys }) => ({
      title,
      keys: keys.filter((key) => matches(title, key)),
    }))
    .filter(({ keys }) => keys.length)

  useEffect(() => {
    invalidField.current?.focus()
  }, [issue])

  function save() {
    for (const key of dimensions) {
      if (dimensionError(edits.values[key])) {
        if (!matches('Appearance', key)) {
          setQuery('')
        }

        setCollapsed(collapsed.filter((title) => title !== 'Appearance'))
        setIssue({ session: session.id, key })
        return
      }
    }

    setIssue(undefined)
    edits.save()
  }

  return (
    <div className={styles.tabGrid}>
      <EditorToolbar label="Filter tweaks" query={query} setQuery={setQuery} />
      <div className={cx(styles.bodyCell, styles.editorContent)}>
        {groups.map(({ title, keys }) => {
          const open = Boolean(filter) || !collapsed.includes(title)

          return (
            <section className={styles.editorGroup} key={title}>
              <h2>
                <button
                  type="button"
                  className={cx(styles.button, styles.disclosure)}
                  aria-expanded={open}
                  disabled={Boolean(filter)}
                  onClick={() =>
                    setCollapsed(
                      open ? collapsed.concat(title) : collapsed.filter((item) => item !== title),
                    )
                  }
                >
                  <Icon name={open ? 'down' : 'right'} />
                  {title}
                </button>
              </h2>
              {open &&
                keys.map((key) => {
                  const value = edits.values[key]
                  const dirty = edits.dirty.includes(key)
                  const numeric = dimensions.some((name) => key === name)
                  const error =
                    numeric && issue?.session === session.id && issue.key === key
                      ? dimensionError(value)
                      : undefined

                  const revert = () => edits.change(key, edits.saved[key])

                  return key === 'Accent color' && typeof value === 'string' ? (
                    <ColorTweak
                      key={key}
                      name={key}
                      value={value}
                      dirty={dirty}
                      disabled={false}
                      commit={(next) => edits.change(key, next)}
                      revert={revert}
                    />
                  ) : (
                    <EditorRow
                      key={key}
                      inputMode={numeric ? 'decimal' : undefined}
                      error={error}
                      inputRef={error ? invalidField : undefined}
                      name={key}
                      value={value}
                      dirty={dirty}
                      change={(next) => edits.change(key, next)}
                      revert={revert}
                    />
                  )
                })}
            </section>
          )
        })}
        {!groups.length && <p className={styles.empty}>No tweaks match your filter.</p>}
      </div>
      <EditorFooter {...edits} save={save} />
    </div>
  )
}
