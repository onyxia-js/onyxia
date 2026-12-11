import { cx } from 'onyxia/cx/index.js'
import styles from '../ui/devtools.module.css'
import type { DevtoolsTab, DevtoolsTabProps } from 'onyxia/devtools/ui/contributions.js'
import { ActionsPanel } from 'onyxia/devtools/workspace/ActionsPanel.js'
import { sessions } from 'onyxia/devtools/workspace/demo.js'
import { TweaksPanel } from 'onyxia/devtools/workspace/Editors.js'
import { LiveActions } from 'onyxia/devtools/workspace/LiveActions.js'
import { LiveTweaksPanel } from 'onyxia/devtools/workspace/LiveTweaks.js'
import { LogsPanel } from 'onyxia/devtools/workspace/LogsPanel.js'
import { SessionsPanel, usePreviewWorkspace } from 'onyxia/devtools/workspace/Preview.js'

function PreviewActions({ sessionId }: { sessionId: string }) {
  const { workspace, run } = usePreviewWorkspace()

  return <ActionsPanel key={sessionId} results={workspace.results} run={run} />
}

function PreviewLogs(props: DevtoolsTabProps) {
  const { workspace, clearLogs } = usePreviewWorkspace()

  if (props.mode !== 'preview') {
    return null
  }

  return (
    <LogsPanel
      key={props.sessionId}
      active={props.active}
      logs={workspace.logs}
      clear={clearLogs}
    />
  )
}

function LiveLogs({
  active,
  logs = [],
  clearLogs,
}: Extract<DevtoolsTabProps, { mode: 'live' }>) {
  return <LogsPanel active={active} logs={logs} clear={clearLogs} />
}

function WorkspaceSessions(props: DevtoolsTabProps) {
  if (props.mode === 'preview') {
    return <SessionsPanel />
  }

  return (
    <div className={styles.tabGrid}>
      <section
        className={cx(styles.bodyCell, styles.content)}
        aria-label="Connected sessions"
      >
        {props.sessions?.map(({ key, project, label, selected, select }) => (
          <button
            className={cx(styles.button, styles.row)}
            key={key}
            type="button"
            aria-pressed={selected}
            onClick={select}
          >
            <span className={styles.fill}>
              {project} · {label}
            </span>
            <span className={styles.meta}>{key.slice(-36, -30)}</span>
          </button>
        )) ?? <p className={styles.empty}>{props.session.label}</p>}
      </section>
    </div>
  )
}

export const devtoolsTabs: readonly DevtoolsTab[] = [
  {
    id: 'tweaks',
    label: 'Tweaks',
    icon: 'tweaks',
    Panel: (props) =>
      props.mode === 'live' ? (
        <LiveTweaksPanel {...props} />
      ) : (
        <TweaksPanel
          session={
            sessions.find(({ id }) => id === props.sessionId) ?? sessions[0]
          }
        />
      ),
  },
  {
    id: 'actions',
    label: 'Actions',
    icon: 'actions',
    Panel: (props) =>
      props.mode === 'live' ? (
        <LiveActions {...props} />
      ) : (
        <PreviewActions sessionId={props.sessionId} />
      ),
  },
  {
    id: 'logs',
    label: 'Logs',
    icon: 'logs',
    Panel: (props) =>
      props.mode === 'live' ? (
        <LiveLogs {...props} />
      ) : (
        <PreviewLogs {...props} />
      ),
  },
  {
    id: 'sessions',
    label: 'Sessions',
    icon: 'sessions',
    Panel: WorkspaceSessions,
  },
]
