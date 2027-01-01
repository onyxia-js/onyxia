import { cx } from 'onyxia/cx'
import { Focus } from 'one/ui'
import type { ReactNode, Ref } from 'react'
import { Icon } from '../ui/Icon.js'
import styles from '../ui/devtools.module.css'

export function ActionRows({ children }: { children: ReactNode }) {
  return (
    <Focus.Group orientation="vertical" loop={false} render={<div className={styles.actionList} />}>
      {children}
    </Focus.Group>
  )
}

export function ActionRow({
  rowRef,
  title,
  label = title,
  configure,
  status,
  running,
  disabled,
  onClick,
}: {
  rowRef: Ref<HTMLButtonElement>
  title: string
  label?: string
  configure: boolean
  status?: string
  running?: boolean
  disabled?: boolean
  onClick(): void
}) {
  const intent = configure ? 'Configure' : 'Run'

  return (
    <Focus.Item
      disabled={disabled}
      render={
        <button
          ref={rowRef}
          type="button"
          className={styles.actionRow}
          aria-label={intent + ' ' + label + (status ? ', ' + status : '')}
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
      }
    />
  )
}
