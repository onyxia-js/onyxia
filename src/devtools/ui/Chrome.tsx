import styles from './devtools.module.css'
import { One } from 'one'
import { Menu, Tabs } from 'one/ui'
import { type ReactNode, useState } from 'react'
import { Icon } from './Icon.tsx'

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

  return (
    <header className={styles['dt-project-bar']}>
      {children}
      {path && (
        <Menu.Root>
          <Menu.Trigger
            className={`${styles['dt-button']} ${styles['dt-icon-button']}`}
            aria-label="Project actions"
          >
            <Icon name="dots" />
          </Menu.Trigger>
          <Menu.Popup className={styles['dt-menu']} align="start">
            <Menu.Item
              className={styles['dt-menu-item']}
              onClick={async () =>
                setFeedback(
                  (await One.Clipboard.setString(path))
                    ? 'Path copied'
                    : 'Could not copy path',
                )
              }
            >
              <Icon name="copy" /> Copy project path
            </Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      )}
      <span className={styles['dt-project-feedback']} role="status">
        {feedback}
      </span>
      {onKeepOnTopChange && (
        <button
          className={`${styles['dt-button']} ${styles['dt-icon-button']}${pinned ? ` ${styles['dt-project-pinned']}` : ''}`}
          type="button"
          aria-label="Keep on top"
          aria-pressed={pinned}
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

type Tab = {
  id: string
  icon?: Parameters<typeof Icon>[0]['name']
  label: string
}

export function TabBar({
  tabs,
  selected,
  select,
  visibleCount = tabs.length,
}: {
  tabs: readonly Tab[]
  selected: string
  select: (id: string) => void
  visibleCount?: number
}) {
  return (
    <div className={styles['dt-nav']}>
      <Tabs.List className={styles['dt-tab-list']} aria-label="DevTools panels">
        {tabs.slice(0, visibleCount).map(({ id, label, icon }) => {
          const active = selected === id

          return (
            <Tabs.Tab
              className={`${styles['dt-tab']}${active ? ` ${styles['dt-tab-selected']}` : ''}`}
              key={id}
              value={id}
              aria-label={label}
            >
              <span className={styles['dt-tab-hover']} aria-hidden="true" />
              {icon && <Icon name={icon} />}
              <span className={styles['dt-tab-label']}>
                {label}
                <span
                  className={styles['dt-tab-label-sizer']}
                  aria-hidden="true"
                >
                  {label}
                </span>
              </span>
              {active && (
                <span
                  className={styles['dt-tab-indicator']}
                  aria-hidden="true"
                />
              )}
            </Tabs.Tab>
          )
        })}
      </Tabs.List>
      {visibleCount < tabs.length && (
        <Menu.Root>
          <Menu.Trigger
            className={`${styles['dt-button']} ${styles['dt-icon-button']}`}
            aria-label="More tabs"
          >
            <Icon name="dots" />
          </Menu.Trigger>
          <Menu.Popup className={styles['dt-menu']} align="end">
            {tabs.slice(visibleCount).map(({ id, label, icon }) => (
              <Menu.Item
                className={styles['dt-menu-item']}
                key={id}
                aria-current={selected === id ? 'true' : undefined}
                onClick={() => select(id)}
              >
                {icon && <Icon name={icon} />} {label}
                {selected === id && <Icon name="check" />}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Root>
      )}
    </div>
  )
}
