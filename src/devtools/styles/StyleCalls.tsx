import styles from '../ui/devtools.module.css'
import { useState } from 'react'
import type { StyleCall } from '../style-calls.js'

export function StyleCalls({ calls }: { calls: readonly StyleCall[] }) {
  const [query, setQuery] = useState('')
  const filter = query.trim().toLowerCase()
  const visible = calls.filter((call) =>
    [call.location, call.source, call.className].some((text) =>
      text.toLowerCase().includes(filter),
    ),
  )

  return (
    <div className={styles['dt-content']}>
      <input
        className={`${styles['dt-input']} ${styles['dt-style-filter']}`}
        aria-label="Filter CSS calls"
        placeholder="Filter CSS calls"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      {visible.map(({ location, source, className }) => (
        <section
          className={`${styles['dt-editor-group']} ${styles['dt-style-call']}`}
          key={location}
        >
          <h2 className={styles['dt-heading']}>{location}</h2>
          <pre>{source}</pre>
          <div>
            Classes <code>{className || 'None'}</code>
          </div>
        </section>
      ))}
      {!visible.length && (
        <p className={styles['dt-empty']} role="status">
          {calls.length
            ? 'No CSS calls match your filter.'
            : 'No CSS calls captured. Enable the DevTools Styles Bun plugin in the app’s development build.'}
        </p>
      )}
    </div>
  )
}
