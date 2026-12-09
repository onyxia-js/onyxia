import type { DevtoolsTab, DevtoolsTabProps } from '../ui/contributions.js'
import { ActionsPanel } from './ActionsPanel.js'
import { sessions } from './demo.js'
import { TweaksPanel } from './Editors.js'
import { LiveActions } from './LiveActions.js'
import { LiveTweaksPanel } from './LiveTweaks.js'
import { LogsPanel } from './LogsPanel.js'
import { SessionsPanel, usePreviewWorkspace } from './Preview.js'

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
    modes: ['preview'],
    Panel: PreviewLogs,
  },
  {
    id: 'sessions',
    label: 'Sessions',
    icon: 'sessions',
    modes: ['preview'],
    Panel: SessionsPanel,
  },
]
