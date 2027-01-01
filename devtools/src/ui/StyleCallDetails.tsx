import { useState } from 'react'
import { cx } from 'onyxia/cx'
import type { StyleCall } from '../style-calls.js'
import { Icon } from './Icon.js'
import styles from './devtools.module.css'

export function StyleCallDetails({
  call,
  heading: Heading = 'h3',
  showClasses = false,
  testId,
}: {
  call: StyleCall
  heading?: 'h2' | 'h3'
  showClasses?: boolean
  testId?: string
}) {
  const [expanded, setExpanded] = useState(showClasses)

  return (
    <section className={cx(styles.editorGroup, styles.styleCall)} data-testid={testId}>
      <div className={styles.inline}>
        <Heading className={styles.fill}>{call.location}</Heading>
        {call.className && (
          <button
            className={styles.button}
            type="button"
            aria-label={'Classes at ' + call.location}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Icon name={expanded ? 'down' : 'right'} />
            Classes
          </button>
        )}
      </div>
      <pre>{call.source}</pre>
      {expanded && call.className && <code>{call.className}</code>}
    </section>
  )
}
