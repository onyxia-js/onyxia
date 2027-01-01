import type { ReactNode } from 'react'
import type { AppCommandInfo } from 'onyxia/app-commands'
import styles from '../ui/devtools.module.css'
import { actionFields } from './action-input.js'

export function ActionArguments({
  action,
  input,
  setInput,
  pending,
  error,
  children,
}: {
  action: AppCommandInfo
  input: string
  setInput(value: string): void
  pending: boolean
  error?: string
  children?: ReactNode
}) {
  const fields = actionFields(action)

  return (
    <>
      <label className={styles.field}>
        Arguments (JSON)
        <textarea
          className={styles.input}
          rows={Math.min(12, fields.length + 2)}
          aria-invalid={Boolean(error)}
          aria-label={`${action.title} arguments (JSON)`}
          disabled={pending || !action.availability.ready}
          value={input}
          onInput={(event) => setInput(event.currentTarget.value)}
        />
      </label>
      {!action.availability.ready && <p>{action.availability.reason ?? 'Action unavailable.'}</p>}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {children}
      {fields.map(({ name, type, description, defaultValue }) => (
        <div key={name}>
          <strong>{name}</strong>{' '}
          <span className={styles.meta}>
            {type} · {defaultValue === undefined ? 'Required' : 'Optional'}
          </span>
          {description && <p className={styles.meta}>{description}</p>}
        </div>
      ))}
    </>
  )
}
