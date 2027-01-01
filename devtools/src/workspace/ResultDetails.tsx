import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Icon } from '../ui/Icon.js'
import { useCopyFeedback } from '../ui/useCopyFeedback.js'

export function ResultDetails({ value }: { value: string | Record<string, unknown> }) {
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
