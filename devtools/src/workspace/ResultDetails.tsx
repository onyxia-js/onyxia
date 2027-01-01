import { type Ref, type RefObject, useEffect, useRef, useState } from 'react'
import type { Outcome } from '../protocol.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Menu } from '../ui/menu.js'
import { Icon } from '../ui/Icon.js'
import { useCopyFeedback } from '../ui/useCopyFeedback.js'

export function ResultsMenu({
  ref,
  viewport,
  results,
  select,
}: {
  ref: Ref<HTMLButtonElement>
  viewport: RefObject<HTMLDivElement | null>
  results: { id: string; title: string }[]
  select(id: string): void
}) {
  if (!results.length) {
    return null
  }

  return (
    <footer className={cx(styles.footerCell, styles.actionFooter)}>
      <Menu
        ref={ref}
        label="Results"
        above
        actions={results.map(({ id, title }) => ({
          id,
          label: title,
          run: () => {
            // Choosing the displayed result again doesn't remount its panel.
            if (viewport.current) {
              viewport.current.scrollTop = 0
            }

            select(id)
          },
        }))}
      >
        Results <Icon name="down" />
      </Menu>
    </footer>
  )
}

export function ActionOutcome({
  outcome,
  title,
  dismiss,
}: {
  outcome: Outcome
  title: string
  dismiss?(): void
}) {
  const [expanded, setExpanded] = useState(false)

  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    section.current?.scrollIntoView({ block: 'nearest' })
  }, [outcome, expanded])

  return (
    <section ref={section} className={styles.outcome} aria-label={`${title} result`}>
      <div className={styles.inline}>
        <strong
          className={cx(
            styles.outcomeStatus,
            styles.fill,
            outcome.ok ? styles.success : styles.error,
          )}
          role="status"
        >
          {dismiss && `${title} · `}
          {outcome.ok ? 'Succeeded' : 'Failed'}
        </strong>
        {outcome.ok && outcome.result && (
          <button
            className={styles.button}
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Icon name={expanded ? 'down' : 'right'} />
            {expanded ? 'Hide details' : 'Details'}
          </button>
        )}
        {dismiss && (
          <button
            type="button"
            className={cx(styles.button, styles.iconButton)}
            aria-label="Dismiss"
            onClick={dismiss}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {!outcome.ok && <ResultDetails value={outcome.message} />}
      {expanded && outcome.ok && outcome.result && <ResultDetails value={outcome.result} />}
    </section>
  )
}

function ResultDetails({ value }: { value: string | Record<string, unknown> }) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)

  return (
    <div className={styles.resultDetails}>
      <pre className={styles.fill}>{text}</pre>
      <CopyResult key={text} text={text} />
    </div>
  )
}

function CopyResult({ text }: { text: string }) {
  const { copy, copied } = useCopyFeedback()

  return (
    <>
      <button
        type="button"
        className={cx(styles.button, styles.iconButton)}
        aria-label={copied ? 'Result copied' : 'Copy result'}
        onClick={() => copy(text)}
      >
        <Icon name={copied ? 'check' : 'copy'} />
      </button>
      {copied === false && (
        <p className={styles.error} role="alert">
          Could not copy result
        </p>
      )}
    </>
  )
}
