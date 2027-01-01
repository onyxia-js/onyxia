import { cx } from 'onyxia/cx'
import type { Ref } from 'react'
import { Icon } from '../ui/Icon.js'
import styles from '../ui/devtools.module.css'

export function ActionRow({
  rowRef,
  title,
  configure,
  status,
  running,
  disabled,
  onClick,
}: {
  rowRef: Ref<HTMLButtonElement>
  title: string
  configure: boolean
  status?: string
  running?: boolean
  disabled?: boolean
  onClick(): void
}) {
  const intent = configure ? 'Configure' : 'Run'

  return (
    <button
      ref={rowRef}
      type="button"
      className={styles.actionRow}
      aria-label={intent + ' ' + title + (status ? ', ' + status : '')}
      disabled={disabled}
      aria-disabled={running || undefined}
      onClick={running ? undefined : onClick}
    >
      <span>{title}</span>
      <span
        className={cx(
          styles.meta,
          styles.inline,
          status === 'Failed' && styles.error,
          status === 'Succeeded' && styles.success,
        )}
      >
        {!disabled && <Icon name={running ? 'clock' : configure ? 'tweaks' : 'play'} />}
        {status ?? intent}
      </span>
    </button>
  )
}
