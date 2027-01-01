import { cx } from 'onyxia/cx'
import styles from './devtools.module.css'
import { useWindow } from 'one/desktop'
import { Menu } from './menu.js'
import { Icon, ProjectBar, WorkspaceTabs } from './index.js'
import { useEffect, useState } from 'react'
import type { LiveSession } from './live-client.js'
import type { useLiveConnection } from './live-client.js'

const sessionKey = (session: LiveSession) => `${session.relayId}:${session.id}`

export function LiveDevtools({
  useConnection,
  supportsKeepOnTop,
}: {
  useConnection: () => ReturnType<typeof useLiveConnection>
  supportsKeepOnTop: boolean
}) {
  const { setLevel, setTitle } = useWindow()
  const { sessions, relayReady, send } = useConnection()
  const [selected, setSelected] = useState<string>()
  const current = sessions.find((session) => sessionKey(session) === selected)
  function sessionName(session: LiveSession) {
    const name = `${session.project} · ${session.label}`
    const duplicate = sessions.some(
      (other) =>
        other !== session && other.project === session.project && other.label === session.label,
    )

    return duplicate ? `${name} · ${session.id.slice(0, 6)}` : name
  }

  const title = current ? `DevTools — ${current.project}` : 'DevTools'

  useEffect(() => {
    setTitle(title)
  }, [setTitle, title])

  const soleSession = sessions.length === 1 ? sessionKey(sessions[0]) : undefined

  useEffect(() => {
    if (selected || !soleSession) {
      return
    }

    const timer = setTimeout(() => setSelected((choice) => choice ?? soleSession), 200)

    return () => clearTimeout(timer)
  }, [selected, soleSession])

  return (
    <main className={styles.devtools}>
      <ProjectBar
        onKeepOnTopChange={
          supportsKeepOnTop ? (pinned) => setLevel(pinned ? 'floating' : 'normal') : undefined
        }
      >
        {current && sessions.length > 1 ? (
          <Menu.Root>
            <Menu.Trigger
              className={cx(styles.button, styles.sessionTrigger)}
              aria-label="App session"
            >
              <SessionIcon label={current.label} />
              <span className={styles.projectName}>{sessionName(current)}</span>
              <Icon name="down" />
            </Menu.Trigger>
            <Menu.Popup className={cx(styles.menu, styles.sessionMenu)} align="start">
              {sessions.map((session) => (
                <Menu.Item
                  className={styles.menuItem}
                  key={sessionKey(session)}
                  onClick={() => setSelected(sessionKey(session))}
                >
                  <span className={styles.fill}>{sessionName(session)}</span>
                  <SessionIcon label={session.label} />
                  {current === session && <Icon name="check" />}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Root>
        ) : (
          <div className={styles.sessionHeading}>
            {current && <SessionIcon label={current.label} />}
            <span className={styles.projectName}>{current?.project ?? 'DevTools'}</span>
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
        <div className={styles.connectionScroll}>
          <section className={styles.connection}>
            <Icon name="sessions" />
            {soleSession && !selected ? (
              <p role="status">Opening session…</p>
            ) : sessions.length ? (
              <>
                <h2>Choose an app session</h2>
                {sessions.map((session) => (
                  <button
                    type="button"
                    className={styles.button}
                    key={sessionKey(session)}
                    onClick={() => setSelected(sessionKey(session))}
                  >
                    <SessionIcon label={session.label} />
                    <span className={styles.fill}>{session.project}</span>
                    <span>{session.label}</span>
                    <code>{session.id.slice(0, 6)}</code>
                    <Icon name="right" />
                  </button>
                ))}
              </>
            ) : (
              <>
                <h2>{selected ? 'App disconnected' : 'Connect an app'}</h2>
                <p role="status">
                  {relayReady
                    ? 'Open or reload the paired app to connect.'
                    : 'Start the sandbox with bun run sandbox.'}
                </p>
                {!relayReady && (
                  <p className={styles.meta}>Run the command from the devtools directory.</p>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

function SessionIcon({ label }: { label: string }) {
  return (
    <span className={styles.sessionPlatformIcon}>
      <Icon name={label === 'Web' ? 'web' : label === 'iOS' ? 'phone' : 'sessions'} />
    </span>
  )
}
