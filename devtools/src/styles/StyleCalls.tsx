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
  const filter = query.trim().toLowerCase()
  const visible = calls.filter((call) =>
    [call.location, call.source, call.className].some((text) =>
      text.toLowerCase().includes(filter),
    ),
  )

  return (
    <div className={embedded ? undefined : styles.content}>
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
        const match = !!filter && call.className.toLowerCase().includes(filter)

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
