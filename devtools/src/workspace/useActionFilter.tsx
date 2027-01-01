import { wordFilter } from '../ui/wordFilter.js'
import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { cx } from 'onyxia/cx'
import { PanelSearch } from '../ui/panel-search.js'
import { PanelFilter } from '../ui/Editors.js'
import styles from '../ui/devtools.module.css'

type Group<T> = { title: string; actions: T[] }

export function useActionFilter<T extends { title: string; id: string }>(groups: Group<T>[]) {
  const search = useContext(PanelSearch)
  const rows = useRef(new Map<string, HTMLButtonElement>())
  const returning = useRef<string | undefined>(undefined)
  const [query, setQuery] = useState('')
  const matches = wordFilter(query)
  const visible = groups
    .map(({ title, actions }) => ({
      title,
      actions: actions.filter((action) => matches(title, action.title, action.id)),
    }))
    .filter(({ actions }) => actions.length)

  const multiple = groups.length > 1 || groups[0]?.actions.length > 1

  function firstResult() {
    for (const group of visible) {
      for (const action of group.actions) {
        const row = rows.current.get(action.id)

        if (row && !row.disabled) {
          return row
        }
      }
    }
  }

  // The command can become unavailable or leave the filtered list while editing.
  useLayoutEffect(() => {
    const id = returning.current

    if (id === undefined) {
      return
    }

    returning.current = undefined

    const row = rows.current.get(id)
    const target = row && !row.disabled ? row : (search?.current ?? firstResult())

    target?.focus()
  })

  return {
    groups: visible,
    returnTo(id: string) {
      returning.current = id
    },
    rowRef(id: string) {
      return (row: HTMLButtonElement | null) => {
        if (!row) {
          rows.current.delete(id)
          return
        }

        rows.current.set(id, row)
      }
    },
    toolbar: (multiple || !!query) && (
      <div className={cx(styles.toolbarCell, styles.toolbar)}>
        <PanelFilter
          firstResult={firstResult}
          label="Filter actions"
          query={query}
          setQuery={setQuery}
        />
      </div>
    ),
    empty: !visible.length && (
      <p className={styles.empty} role="status">
        {groups.length ? 'No actions match your filter.' : 'No registered actions.'}
      </p>
    ),
  }
}
