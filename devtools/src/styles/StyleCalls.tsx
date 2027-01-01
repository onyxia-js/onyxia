import { wordFilter } from '../ui/wordFilter.js'
import { PanelFilter } from '../ui/Editors.js'
import { StyleCallDetails } from '../ui/StyleCallDetails.js'
import type { StyleCall } from '../style-calls.js'
import styles from '../ui/devtools.module.css'

export function StyleCalls({
  calls,
  search,
}: {
  calls: readonly StyleCall[]
  search?: { query: string; setQuery(value: string): void; picking?: boolean }
}) {
  const filter = search?.query.trim() ?? ''
  const matches = wordFilter(filter)
  const visible = calls.filter((call) => matches(call.location, call.source, call.className))

  return (
    <div className={search ? styles.content : styles.embeddedCalls}>
      {search ? (
        <PanelFilter
          clearOnEscape={!search.picking}
          label="Filter CSS calls"
          query={search.query}
          setQuery={search.setQuery}
        />
      ) : (
        <h3 className={styles.editorHeading}>Panda CSS calls</h3>
      )}
      {visible.map((call) => {
        // Reveal generated classes when they explain why the call matched.
        const match = !!filter && (matches(call.className) || !matches(call.location, call.source))

        return (
          <StyleCallDetails
            key={call.location + ':' + match}
            call={call}
            showClasses={match}
            heading={search ? 'h2' : 'h3'}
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
