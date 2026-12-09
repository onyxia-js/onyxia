import type { DevtoolsTab } from '../ui/contributions.js'
import { ReadActionPanel } from '../ui/ReadActionPanel.js'
import { queryHealthAction } from './action-id.js'

export const devtoolsTabs: readonly DevtoolsTab[] = [
  {
    id: 'queries',
    label: 'Queries',
    icon: 'database',
    modes: ['live'],
    Panel: (props) =>
      props.mode === 'live' && (
        <ReadActionPanel
          {...props}
          actionId={queryHealthAction}
          label="Run query check"
          unavailable="This app has no database query probe."
          render={({ ok, durationMs }) => (
            <p>
              {ok ? 'Query succeeded' : 'Query failed'} ·{' '}
              {typeof durationMs === 'number' && durationMs.toFixed(1)} ms
            </p>
          )}
        />
      ),
  },
]
