import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Menu } from '../ui/menu.js'
import { createContext, useContext, useState } from 'react'
import { ProjectBar } from '../ui/Chrome.js'
import { Icon } from '../ui/Icon.js'
import { WorkspaceShell, WorkspaceTabs } from '../ui/WorkspaceTabs.js'
import type { ActionResult } from './ActionsPanel.js'
import { type Action, type Log, projectPath, type Session, sampleLogs, sessions } from './demo.js'

const PreviewContext = createContext<{
  session: Session
  selectSession(session: Session): void
  workspace: Workspace
  run(action: Action, input?: Record<string, string>): void
  editDraft(id: string, input?: Record<string, string>): void
  clearLogs(): void
} | null>(null)

export function usePreviewWorkspace() {
  const workspace = useContext(PreviewContext)

  if (!workspace) {
    throw new Error('Preview tabs require the sample workspace')
  }

  return workspace
}

type Workspace = {
  route: string
  logs: Log[]
  results: ActionResult[]
  drafts: ReadonlyMap<string, Record<string, string>>
}

function createWorkspace(session: Session): Workspace {
  return { route: '/', logs: sampleLogs(session), results: [], drafts: new Map() }
}

/**
 * Renders the sample workspace used by the DevTools web app.
 * @param props - Pass `onKeepOnTopChange` to show the window pin control.
 */
export function DevtoolsPreview({
  onKeepOnTopChange,
}: {
  onKeepOnTopChange?: (pinned: boolean) => void
} = {}) {
  const [session, setSession] = useState<Session>(sessions[0])
  const [workspaces, setWorkspaces] = useState(() => ({
    web: createWorkspace(sessions[0]),
    ios: createWorkspace(sessions[1]),
  }))

  const workspace = workspaces[session.id]

  function updateWorkspace(update: (current: Workspace) => Workspace) {
    setWorkspaces((current) => ({
      ...current,
      [session.id]: update(current[session.id]),
    }))
  }

  function editDraft(id: string, input?: Record<string, string>) {
    updateWorkspace((current) => {
      const drafts = new Map(current.drafts)

      if (input) {
        drafts.set(id, input)
      } else {
        drafts.delete(id)
      }

      return { ...current, drafts }
    })
  }

  function run(action: Action, input: Record<string, string> = {}) {
    const at = new Date().toISOString().slice(11, 19)

    updateWorkspace((current) => {
      const failed = action.id === 'navigate' && !input.path?.startsWith('/')
      const route = action.id === 'navigate' && !failed ? input.path : current.route

      const data = failed
        ? 'Enter a route starting with /.'
        : {
            platform: session.platform,
            route,
            ...(action.id === 'log' && { message: input.message }),
            ...(action.id === 'ready' && { ready: true }),
            ...(action.id === 'reload' && { reloaded: true }),
          }

      const line = action.id === 'log' ? input.message : `[actions] ${action.title}`

      const drafts = new Map(current.drafts)

      if (!failed) {
        drafts.delete(action.id)
      }

      return {
        drafts,
        route,
        results: [
          { action, data, failed, input },
          ...current.results.filter((result) => result.action.id !== action.id),
        ],
        logs: [
          ...current.logs,
          {
            id: (current.logs.at(-1)?.id ?? -1) + 1,
            at,
            line,
            level: failed ? 'error' : 'info',
          },
        ],
      }
    })
  }

  return (
    <WorkspaceShell>
      <ProjectBar path={projectPath} onKeepOnTopChange={onKeepOnTopChange}>
        <Menu
          label={`App session, ${session.platform} ${session.name}`}
          align="start"
          actions={sessions.map((item) => ({
            label: item.platform,
            ariaLabel: item.name + ' ' + item.platform,
            current: item.id === session.id,
            run: () => setSession(item),
            content: (
              <>
                <Icon name={item.icon} />
                {item.platform}
              </>
            ),
          }))}
        >
          <span className={styles.sessionPlatformIcon}>
            <Icon name={session.icon} />
          </span>
          <span className={styles.sampleProjectName}>
            {session.name} · {session.platform}
          </span>
          <Icon name="down" />
        </Menu>
        <span className={styles.badge}>Preview</span>
      </ProjectBar>

      <PreviewContext.Provider
        value={{
          session,
          selectSession: setSession,
          workspace,
          editDraft,
          run,
          clearLogs: () => updateWorkspace((current) => ({ ...current, logs: [] })),
        }}
      >
        <WorkspaceTabs mode="preview" sessionId={session.id} />
      </PreviewContext.Provider>
    </WorkspaceShell>
  )
}

export function SessionsPanel() {
  const { session: selected, selectSession } = usePreviewWorkspace()
  const [diagnostics, setDiagnostics] = useState(false)

  return (
    <div className={styles.tabGrid}>
      <div className={cx(styles.bodyCell, styles.content)}>
        <h2 className={cx(styles.heading, styles.headingFirst)}>Sessions ({sessions.length})</h2>
        {sessions.map((session) => (
          <button
            className={styles.actionRow}
            key={session.id}
            type="button"
            aria-pressed={session.id === selected.id}
            onClick={() => selectSession(session)}
          >
            <span className={styles.fill}>{session.name}</span>
            <span className={cx(styles.inline, styles.platform)}>
              <span className={styles.sessionPlatformIcon}>
                <Icon name={session.icon} />
              </span>
              <span className={styles.meta}>{session.platform}</span>
            </span>
            {session.id === selected.id && <Icon name="check" />}
          </button>
        ))}
        <button
          className={cx(styles.button, styles.diagnostics)}
          type="button"
          aria-expanded={diagnostics}
          onClick={() => setDiagnostics(!diagnostics)}
        >
          <Icon name={diagnostics ? 'down' : 'right'} /> Diagnostics
        </button>
        {diagnostics && (
          <div className={styles.row}>
            <code>one:dev-server</code> <span className={styles.meta}>Sample backend</span>
          </div>
        )}
      </div>
    </div>
  )
}
