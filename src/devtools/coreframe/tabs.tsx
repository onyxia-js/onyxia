import type { DevtoolsTab } from '../ui/contributions.js'
import { ReadActionPanel } from '../ui/ReadActionPanel.js'
import { coreframeStatusAction } from './action-id.js'

export const devtoolsTabs: readonly DevtoolsTab[] = [
  {
    id: 'coreframe-dev',
    label: 'Dev',
    icon: 'logs',
    modes: ['live'],
    Panel: (props) =>
      props.mode === 'live' && (
        <ReadActionPanel
          {...props}
          actionId={coreframeStatusAction}
          label="Refresh managed status"
          unavailable="This app has no Coreframe managed status connection."
          render={({ mode, commit, phase, failedChecks }) => (
            <dl>
              <dt>Mode</dt>
              <dd>{String(mode)}</dd>
              {typeof commit === 'string' && commit && (
                <>
                  <dt>Commit</dt>
                  <dd>
                    <code>{commit}</code>
                  </dd>
                </>
              )}
              {typeof phase === 'string' && phase && (
                <>
                  <dt>Phase</dt>
                  <dd>{phase}</dd>
                </>
              )}
              <dt>Failed checks</dt>
              <dd>{String(failedChecks)}</dd>
            </dl>
          )}
        />
      ),
  },
]
