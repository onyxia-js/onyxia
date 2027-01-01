import { ProjectBar, WorkspaceTabs } from '@onyxia-js/devtools/ui'
import { activateScenario, configureScenarios, registerScenarios } from 'onyxia/scenarios'
import { useEffect, useState } from 'react'
import { retryExport, send, session } from '../review'

export default function Review() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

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
      <WorkspaceTabs mode="live" session={session} send={send} />
    </main>
  )
}
