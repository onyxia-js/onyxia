import { cx } from 'onyxia/cx'
import styles from './devtools.module.css'
import { One } from 'one'
import { Menu } from './menu.js'
import { type ReactNode, useEffect, useState } from 'react'
import { Icon } from './Icon.js'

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
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (!feedback) {
      return
    }

    const timer = setTimeout(() => setFeedback(''), 2500)

    return () => clearTimeout(timer)
  }, [feedback])

  async function copyPath(value: string) {
    setFeedback('')
    try {
      setFeedback((await One.Clipboard.setString(value)) ? 'Path copied' : 'Could not copy path')
    } catch {
      setFeedback('Could not copy path')
    }
  }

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
            <Menu.Item className={styles.menuItem} onClick={() => copyPath(path)}>
              <Icon name="copy" /> Copy project path
            </Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      )}
      <span className={styles.projectFeedback} role="status">
        {feedback}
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
