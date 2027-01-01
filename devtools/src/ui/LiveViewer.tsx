import styles from './devtools.module.css'
import { useWindow } from 'one/desktop'
import { Menu } from './menu.js'
import { SandboxCommand } from './Chrome.js'
import { Icon, ProjectBar } from './index.js'
import { WorkspacePanels, WorkspaceShell } from './WorkspaceTabs.js'
import { useEffect, useState } from 'react'
import type { LiveSession, useLiveConnection } from './live-client.js'

const sessionKey = (session: LiveSession) => `${session.relayId}:${session.id}`

export function LiveDevtools({
  useConnection,
  supportsKeepOnTop,
}: {
  useConnection: () => ReturnType<typeof useLiveConnection>
  supportsKeepOnTop: boolean
}) {
  const { setLevel, setTitle } = useWindow()
  const connection = useConnection()

  return (
    <SessionViewer
      connection={connection}
      setTitle={setTitle}
      onKeepOnTopChange={
        supportsKeepOnTop ? (pinned) => setLevel(pinned ? 'floating' : 'normal') : undefined
      }
    />
  )
}

export function SessionViewer({
  connection: { sessions, relayReady, send },
  setTitle,
  onKeepOnTopChange,
}: {
  connection: ReturnType<typeof useLiveConnection>
  setTitle(title: string): void
  onKeepOnTopChange?(pinned: boolean): void
}) {
  // A reconnect remounts the panels with fresh app data. Only the tab choice survives.
  const [panel, setPanel] = useState<string>()
  const [selected, setSelected] = useState<string>()
  const current = sessions.find((session) => sessionKey(session) === selected)

  const names = Map.groupBy(sessions, ({ project, label }) => `${project} · ${label}`)
  const sharedProject =
    sessions.length > 1 && sessions.every((session) => session.project === sessions[0].project)
      ? sessions[0].project
      : undefined

  const shortIds = new Map<LiveSession, string>()

  for (const group of names.values()) {
    if (group.length > 1) {
      for (const session of group) {
        shortIds.set(session, session.id.slice(0, 6))
      }
    }
  }

  function sessionLabel(session: LiveSession) {
    const id = shortIds.get(session)

    return id ? `${session.label} · ${id}` : session.label
  }

  function sessionName(session: LiveSession) {
    return `${session.project} · ${sessionLabel(session)}`
  }

  const currentId = current && shortIds.get(current)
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
    <WorkspaceShell>
      <ProjectBar onKeepOnTopChange={onKeepOnTopChange}>
        {current && sessions.length > 1 ? (
          <Menu
            label="App session"
            align="start"
            actions={sessions.map((session) => {
              const label = sharedProject ? sessionLabel(session) : sessionName(session)

              return {
                label,
                id: sessionKey(session),
                ariaLabel: sessionName(session),
                current: session === current,
                run: () => setSelected(sessionKey(session)),
                content: (
                  <>
                    <SessionIcon label={session.label} />
                    <span className={styles.fill}>{label}</span>
                  </>
                ),
              }
            })}
          >
            <SessionIcon label={current.label} />
            <span className={styles.sessionName} data-testid="active-session-name">
              <span className={styles.projectName}>{current.project}</span>
              <span className={styles.sessionLabel}>{' · ' + current.label}</span>
            </span>
            {currentId && <code data-testid="active-session-id">{currentId}</code>}
            <Icon name="down" />
          </Menu>
        ) : (
          <div className={styles.sessionHeading}>
            {current && <SessionIcon label={current.label} />}
            <span className={styles.projectName}>{current?.project ?? 'DevTools'}</span>
          </div>
        )}
      </ProjectBar>
      {current ? (
        <WorkspacePanels
          selection={panel}
          select={setPanel}
          mode="live"
          session={current}
          logs={current.logs}
          clearLogs={current.clearLogs}
          sessions={sessions.map((session) => ({
            key: sessionKey(session),
            project: session.project,
            label: sessionLabel(session),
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
                {sharedProject && <span className={styles.sharedProject}>{sharedProject}</span>}
                {sessions.map((session) => (
                  <button
                    type="button"
                    className={styles.button}
                    key={sessionKey(session)}
                    aria-label={sessionName(session)}
                    onClick={() => setSelected(sessionKey(session))}
                  >
                    <SessionIcon label={session.label} />
                    {!sharedProject && <span className={styles.fill}>{session.project}</span>}
                    <span className={sharedProject ? styles.fill : undefined}>{session.label}</span>
                    {shortIds.has(session) && <code>{shortIds.get(session)}</code>}
                    <Icon name="right" />
                  </button>
                ))}
              </>
            ) : (
              <>
                <h2>{selected ? 'App disconnected' : 'Connect an app'}</h2>
                {relayReady ? (
                  <p role="status">Open or reload the paired app to connect.</p>
                ) : (
                  <SandboxCommand />
                )}
              </>
            )}
          </section>
        </div>
      )}
    </WorkspaceShell>
  )
}

function SessionIcon({ label }: { label: string }) {
  return (
    <span className={styles.sessionPlatformIcon}>
      <Icon
        name={
          label === 'Web' ? 'web' : label === 'iOS' || label === 'Android' ? 'phone' : 'sessions'
        }
      />
    </span>
  )
}
