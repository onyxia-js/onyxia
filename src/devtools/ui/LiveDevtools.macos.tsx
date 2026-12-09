import styles from './devtools.module.css'
import { useWindow } from 'one/desktop'
import { Menu } from 'one/ui'
import { Icon, ProjectBar, WorkspaceTabs } from 'onyxia/devtools/ui'
import { useEffect, useState } from 'react'
import { type LiveSession, useLiveConnection } from './live-connection.macos.ts'

const sessionKey = (session: LiveSession) => `${session.relayId}:${session.id}`

export default function LiveDevtools() {
  const { setLevel, setTitle } = useWindow()
  const { sessions, relayReady, send } = useLiveConnection()
  const [selected, setSelected] = useState<string>()
  const current = sessions.find((session) => sessionKey(session) === selected)
  const title = current ? `DevTools — ${current.project}` : 'DevTools'

  useEffect(() => {
    setTitle(title)
  }, [setTitle, title])

  const soleSession =
    sessions.length === 1 ? sessionKey(sessions[0]) : undefined

  useEffect(() => {
    if (selected || !soleSession) {
      return
    }

    const timer = setTimeout(
      () => setSelected((choice) => choice ?? soleSession),
      200,
    )

    return () => clearTimeout(timer)
  }, [selected, soleSession])

  return (
    <main className={styles.devtools}>
      <ProjectBar
        onKeepOnTopChange={(pinned) => setLevel(pinned ? 'floating' : 'normal')}
      >
        {sessions.length > 1 || (selected && !current && soleSession) ? (
          <Menu.Root>
            <Menu.Trigger
              className={`${styles['dt-button']} ${styles['dt-session-trigger']}`}
              aria-label="App session"
            >
              {current && <SessionIcon label={current.label} />}
              <span className={styles['dt-project-name']}>
                {current?.project ?? 'Choose a session'}
              </span>
              <Icon name="down" />
            </Menu.Trigger>
            <Menu.Popup
              className={`${styles['dt-menu']} ${styles['dt-session-menu']}`}
              align="start"
            >
              {sessions.map((session) => (
                <Menu.Item
                  className={styles['dt-menu-item']}
                  key={sessionKey(session)}
                  onClick={() => setSelected(sessionKey(session))}
                >
                  <span className={styles['dt-fill']}>
                    {session.project} · {session.label} ·{' '}
                    {session.id.slice(0, 6)}
                  </span>
                  <SessionIcon label={session.label} />
                  {current === session && <Icon name="check" />}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Root>
        ) : (
          <div className={styles['dt-session-heading']}>
            {current && <SessionIcon label={current.label} />}
            <span className={styles['dt-project-name']}>
              {current?.project ?? 'DevTools'}
            </span>
          </div>
        )}
      </ProjectBar>
      {current ? (
        <WorkspaceTabs
          mode="live"
          key={sessionKey(current)}
          session={current}
          logs={current.logs}
          clearLogs={current.clearLogs}
          sessions={sessions.map((session) => ({
            key: sessionKey(session),
            project: session.project,
            label: session.label,
            selected: current === session,
            select: () => setSelected(sessionKey(session)),
          }))}
          send={(command) => send(current, command)}
        />
      ) : (
        <div className={`${styles['dt-panel']} ${styles['dt-centered']}`}>
          <p className={styles['dt-empty']} role="status">
            {sessions.length > 0
              ? 'Choose an app session to open its DevTools.'
              : selected
                ? 'App disconnected. Waiting to reconnect.'
                : relayReady
                  ? 'Waiting for the app to connect.'
                  : 'Start the sandbox with bun run devtools:sandbox.'}
          </p>
        </div>
      )}
    </main>
  )
}

function SessionIcon({ label }: { label: string }) {
  return (
    <span className={styles['dt-session-platform-icon']}>
      <Icon
        name={label === 'Web' ? 'web' : label === 'iOS' ? 'phone' : 'sessions'}
      />
    </span>
  )
}
