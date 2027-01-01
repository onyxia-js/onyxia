import { useState } from 'react'
import { cx } from 'onyxia/cx'
import type { StyleCall } from '../style-calls.js'
import { useCopyFeedback } from './useCopyFeedback.js'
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
  const classes = expanded && call.className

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
      {classes && <GeneratedClasses location={call.location} value={classes} />}
    </section>
  )
}

function GeneratedClasses({ location, value }: { location: string; value: string }) {
  const { copy, copied } = useCopyFeedback(value)

  return (
    <>
      <div className={styles.inline}>
        <code className={styles.fill}>{value}</code>
        <button
          className={cx(styles.button, styles.iconButton)}
          type="button"
          aria-label={(copied ? 'Copied classes at ' : 'Copy classes at ') + location}
          onClick={() => copy(value)}
        >
          <Icon name={copied ? 'check' : 'copy'} />
        </button>
      </div>
      {copied === false && (
        <span className={styles.meta} role="status">
          Could not copy classes
        </span>
      )}
    </>
  )
}
