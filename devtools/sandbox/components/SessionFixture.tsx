import { useState } from 'react'
import { WorkspaceInputs } from './WorkspaceInputs'
// Use the built viewer so the sandbox plugin supplies the same tab registry as the app.
import { SessionViewer } from '../../dist/ui/LiveViewer'
import type { LiveSession } from '../../dist/ui/live-client'

function session(id: string, line: string): LiveSession {
  return {
    id,
    project: 'StudioMobileApplicationDevelopment',
    relayId: 'local',
    label: 'Web',
    logs: [{ id: 1, at: '10:11:12', level: 'info', line }],
    clearLogs() {},
    snapshot: {
      actions: [
        {
          id: 'refresh',
          title: 'Refresh',
          availability: { ready: true },
          input: undefined,
          execution: undefined,
          result: undefined,
        },
      ],
      tweaks: [],
    },
  }
}

const first = session('111111-aaaa', 'First log')
const second = session('222222-bbbb', 'Second log')

export function SessionFixture() {
  const [relayReady, setRelayReady] = useState(false)
  const [sessions, setSessions] = useState<LiveSession[]>([])
  const [title, setTitle] = useState('')
  const [request, setRequest] = useState('')

  function connect(next: LiveSession[]) {
    setRelayReady(true)
    setSessions(next)
  }

  return (
    <>
      <WorkspaceInputs reorderSessions={() => setSessions((list) => [...list].reverse())} />
      {!sessions.length && (
        <button onClick={() => setRelayReady(!relayReady)}>
          {relayReady ? 'Stop relay' : 'Start relay'}
        </button>
      )}
      <button onClick={() => connect([first])}>Connect one</button>
      <button onClick={() => connect([first, second])}>Connect both</button>
      <button onClick={() => setSessions([])}>Disconnect all</button>
      <output data-testid="viewer-title">{title}</output>
      <output data-testid="request">{request}</output>
      <SessionViewer
        connection={{
          sessions,
          relayReady,
          send: async (target, command) => {
            if (command.type !== 'action.run') {
              return { ok: false, message: 'Expected an action' }
            }

            setRequest(target.id + ' ' + command.id)
            return { ok: true }
          },
        }}
        setTitle={setTitle}
      />
    </>
  )
}
