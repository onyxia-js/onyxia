import { useRef, useState } from 'react'
import { cx } from 'onyxia/cx'
import { PanelFilter } from '../ui/Editors.js'
import styles from '../ui/devtools.module.css'

type Group<T> = { title: string; actions: T[] }

export function useActionFilter<T extends { title: string; id: string }>(groups: Group<T>[]) {
  const returning = useRef<string | undefined>(undefined)
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const visible = !needle
    ? groups
    : groups
        .map(({ title, actions }) => ({
          title,
          actions: title.toLowerCase().includes(needle)
            ? actions
            : actions.filter(
                (action) =>
                  action.title.toLowerCase().includes(needle) ||
                  action.id.toLowerCase().includes(needle),
              ),
        }))
        .filter((group) => group.actions.length)

  const multiple = groups.length > 1 || groups[0]?.actions.length > 1

  return {
    groups: visible,
    returnTo(id: string) {
      returning.current = id
    },
    rowRef(id: string) {
      return (row: HTMLButtonElement | null) => {
        if (row && returning.current === id) {
          returning.current = undefined
          row.focus()
        }
      }
    },
    toolbar: (multiple || !!query) && (
      <div className={cx(styles.toolbarCell, styles.toolbar)}>
        <PanelFilter label="Filter actions" query={query} setQuery={setQuery} />
      </div>
    ),
    empty: !visible.length && (
      <p className={styles.empty} role="status">
        {groups.length ? 'No actions match your filter.' : 'No registered actions.'}
      </p>
    ),
  }
}
