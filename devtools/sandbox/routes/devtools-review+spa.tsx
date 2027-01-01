import type { Command, LogRecord } from '@onyxia-js/devtools/protocol'
import { ProjectBar, WorkspaceTabs } from '@onyxia-js/devtools/ui'
import { activateScenario, configureScenarios, registerScenarios } from 'onyxia/scenarios'
import { useEffect, useState } from 'react'
import { retryExport, send, reviewSession } from '../review'

export default function Review() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  const [format, setFormat] = useState<string | null>(null)
  const [logs, setLogs] = useState<LogRecord[]>([])

  async function dispatch(command: Command) {
    const outcome = await send(command)

    if (outcome.ok && command.type === 'tweak.set' && typeof command.value === 'string') {
      setFormat(command.value)
    } else if (outcome.ok && command.type === 'tweak.revert') {
      setFormat(null)
    }

    if (command.type === 'action.run') {
      // Use a deterministic clock so identical replays produce comparable captures.
      setLogs((records) => {
        const id = records.length + 1
        const at = new Date(Date.UTC(2026, 0, 1, 9, 30, records.length * 3))
          .toISOString()
          .slice(11, 19)

        const line = outcome.ok
          ? `Exported ${command.input.Name} as ${command.input.Format}.`
          : `${command.input.Name}: ${outcome.message}`

        return [...records, { id, at, line, level: outcome.ok ? 'info' : 'error' }]
      })
    }

    return outcome
  }

  useEffect(() => {
    // One runs browser tests against a production build of this isolated sandbox.
    const config = configureScenarios({ testBuild: true })
    const catalog = registerScenarios([retryExport])
    let active = true

    void activateScenario(retryExport).then(
      () => {
        if (active) {
          setStatus('ready')
        }
      },
      () => {
        if (active) {
          setStatus('failed')
        }
      },
    )

    return () => {
      active = false
      config.dispose()
      void catalog.disposeAndClearOwned().catch(console.error)
    }
  }, [])

  if (status !== 'ready') {
    return status === 'failed' ? <p role="alert">Could not start the review.</p> : null
  }

  return (
    <main className="devtools">
      <ProjectBar>
        <strong>Studio</strong>
      </ProjectBar>
      <WorkspaceTabs
        mode="live"
        session={reviewSession(format)}
        send={dispatch}
        logs={logs}
        clearLogs={() => setLogs([])}
      />
    </main>
  )
}
