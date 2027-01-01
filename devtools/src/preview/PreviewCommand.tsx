import { useRef, useState } from 'react'
import { runAppCommand, type AppCommandInfo } from 'onyxia/app-commands'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Icon } from '../ui/Icon.js'
import {
  type ArgumentsDraft,
  type FieldIssue,
  actionFields,
  initialArguments,
  parseArguments,
} from '../workspace/action-input.js'

import { ActionArguments } from '../workspace/ActionArguments.js'

type Editor = { input?: ArgumentsDraft; issue?: FieldIssue; pending?: boolean; error?: string }

export function PreviewCommand({
  action,
  onResult,
}: {
  action: AppCommandInfo
  onResult(message: string): void
}) {
  const runFocused = useRef(false)
  const restoreFocus = useRef(false)
  const [editor, setEditor] = useState<Editor>({})
  const { input, pending = false, error } = editor
  const configure = actionFields(action).length > 0
  const { title, availability } = action

  const unavailable = !availability.ready && (
    <span className={styles.meta} role="status">
      {availability.reason ?? 'Action unavailable.'}
    </span>
  )

  function cancel() {
    restoreFocus.current = true
    setEditor({})
  }

  async function run() {
    if (!availability.ready || pending) {
      return
    }

    const args = parseArguments(action, input ?? {})

    if (!args.value) {
      setEditor({ input, issue: args.error })
      return
    }

    setEditor({ input, pending: true })
    try {
      const result = await runAppCommand(action.id, args.value)

      onResult(title + ' · ' + result.status)
      if (result.status === 'succeeded') {
        restoreFocus.current = runFocused.current
        setEditor({})
      } else {
        setEditor({ input, error: result.error?.message ?? result.status })
      }
    } catch {
      setEditor({ input, error: 'Could not run ' + title + '.' })
    }
  }

  if (input === undefined) {
    return (
      <>
        <button
          className={styles.button}
          ref={(button) => {
            if (button && restoreFocus.current) {
              restoreFocus.current = false
              button.focus()
            }
          }}
          aria-label={configure ? 'Configure ' + title : title}
          disabled={!availability.ready}
          aria-disabled={pending || undefined}
          onClick={() => (configure ? setEditor({ input: initialArguments(action) }) : void run())}
        >
          <Icon name={configure ? 'tweaks' : 'play'} />
          {pending ? 'Running ' + title + '…' : title}
        </button>
        {unavailable}
        {error && (
          <span className={styles.error} role="alert">
            {error}
          </span>
        )}
      </>
    )
  }

  return (
    <form
      className={cx(styles.form, styles.previewCommand)}
      aria-label={title}
      onSubmit={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (
          !event.defaultPrevented &&
          !pending &&
          !event.nativeEvent.isComposing &&
          event.key === 'Escape'
        ) {
          event.preventDefault()
          cancel()
        }
      }}
    >
      <strong>{title}</strong>
      {action.effects?.summary && <span className={styles.meta}>{action.effects.summary}</span>}
      <ActionArguments
        {...{ action, input, pending }}
        error={editor.issue}
        setInput={(value) => setEditor({ input: value })}
      />
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
      {unavailable}
      <div className={styles.inline}>
        <button
          type="button"
          className={cx(styles.button, styles.primary)}
          disabled={!availability.ready}
          aria-disabled={pending || undefined}
          onFocus={() => {
            runFocused.current = true
          }}
          onBlur={() => {
            runFocused.current = false
          }}
          aria-label={'Run ' + title}
          onClick={() => void run()}
        >
          <Icon name="play" />
          {pending ? 'Running…' : 'Run action'}
        </button>
        <button type="button" className={styles.button} disabled={pending} onClick={cancel}>
          <Icon name="close" />
          <span>Cancel</span>
        </button>
      </div>
    </form>
  )
}
