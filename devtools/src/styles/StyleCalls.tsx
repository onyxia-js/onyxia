import { wordFilter } from '../ui/wordFilter.js'
import { PanelFilter } from '../ui/Editors.js'
import { useState } from 'react'
import { StyleCallDetails } from '../ui/StyleCallDetails.js'
import type { StyleCall } from '../style-calls.js'
import styles from '../ui/devtools.module.css'

export function StyleCalls({
  calls,
  embedded = false,
  picking,
}: {
  calls: readonly StyleCall[]
  embedded?: boolean
  picking?: boolean
}) {
  const [query, setQuery] = useState('')
  const filter = query.trim()
  const matches = wordFilter(filter)
  const visible = calls.filter((call) => matches(call.location, call.source, call.className))

  return (
    <div className={embedded ? styles.embeddedCalls : styles.content}>
      {embedded ? (
        <h3 className={styles.editorHeading}>Panda CSS calls</h3>
      ) : (
        <PanelFilter
          clearOnEscape={!picking}
          label="Filter CSS calls"
          query={query}
          setQuery={setQuery}
        />
      )}
      {visible.map((call) => {
        // Reveal generated classes when they explain why the call matched.
        const match = !!filter && (matches(call.className) || !matches(call.location, call.source))

        return (
          <StyleCallDetails
            key={call.location + ':' + match}
            call={call}
            showClasses={match}
            heading={embedded ? 'h3' : 'h2'}
          />
        )
      })}
      {!visible.length && (
        <p className={styles.empty} role="status">
          {calls.length
            ? 'No CSS calls match your filter.'
            : 'No CSS calls captured. Enable the DevTools Styles Bun plugin in the app’s development build.'}
        </p>
      )}
    </div>
  )
}
