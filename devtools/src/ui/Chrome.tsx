import { cx } from 'onyxia/cx'
import styles from './devtools.module.css'
import { One } from 'one'
import { Menu } from './menu.js'
import { type ReactNode, useEffect, useState } from 'react'
import { Icon } from './Icon.js'

function useCopyFeedback() {
  const [copied, setCopied] = useState<boolean>()

  useEffect(() => {
    if (copied === undefined) {
      return
    }

    const timer = setTimeout(() => setCopied(undefined), 2500)

    return () => clearTimeout(timer)
  }, [copied])

  async function copy(value: string) {
    setCopied(undefined)
    try {
      setCopied(await One.Clipboard.setString(value))
    } catch {
      setCopied(false)
    }
  }

  return { copied, copy }
}

const sandboxCommand = 'bun run sandbox'

export function SandboxCommand() {
  const { copy, copied } = useCopyFeedback()

  return (
    <>
      <p>In a terminal, run this from the devtools directory.</p>
      <div className={styles.sandboxCommand}>
        <code>{sandboxCommand}</code>
        <button
          type="button"
          aria-label="Copy sandbox command"
          className={styles.button}
          onClick={() => copy(sandboxCommand)}
        >
          <Icon name={copied ? 'check' : 'copy'} />
          <span role="status">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <p className={styles.meta} role="status">
        {copied === false ? 'Could not copy command' : 'The sandbox opens in a paired browser tab.'}
      </p>
    </>
  )
}

export function ProjectBar({
  children,
  path,
  onKeepOnTopChange,
}: {
  children: ReactNode
  path?: string
  onKeepOnTopChange?: (pinned: boolean) => void
}) {
  const [pinned, setPinned] = useState(false)
  const { copy, copied } = useCopyFeedback()

  return (
    <header className={styles.projectBar}>
      {children}
      {path && (
        <Menu.Root>
          <Menu.Trigger
            className={cx(styles.button, styles.iconButton)}
            aria-label="Project actions"
          >
            <Icon name="dots" />
          </Menu.Trigger>
          <Menu.Popup className={styles.menu} align="start">
            <Menu.Item className={styles.menuItem} onClick={() => copy(path)}>
              <Icon name="copy" /> Copy project path
            </Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      )}
      <span className={styles.projectFeedback} role="status">
        {copied === undefined ? '' : copied ? 'Path copied' : 'Could not copy path'}
      </span>
      {onKeepOnTopChange && (
        <button
          className={cx(styles.button, styles.iconButton, pinned && styles.projectPinned)}
          type="button"
          aria-label="Keep on top"
          aria-pressed={pinned}
          data-testid={pinned ? 'window-pinned' : 'window-unpinned'}
          onClick={() => {
            onKeepOnTopChange(!pinned)
            setPinned(!pinned)
          }}
        >
          <Icon name="pin" />
        </button>
      )}
    </header>
  )
}
