import type { DevtoolsTab } from 'onyxia/devtools/ui/contributions.js'
import { sessions } from 'onyxia/devtools/workspace/demo.js'
import { LiveInspector } from 'onyxia/devtools/styles/LiveInspector.js'
import { PreviewStyles } from 'onyxia/devtools/styles/PreviewStyles.js'

export const devtoolsTabs: readonly DevtoolsTab[] = [
  {
    id: 'styles',
    label: 'Styles',
    icon: 'styles',
    Panel: (props) =>
      props.mode === 'live' ? (
        <LiveInspector {...props} />
      ) : (
        <PreviewStyles
          session={
            sessions.find(({ id }) => id === props.sessionId) ?? sessions[0]
          }
        />
      ),
  },
]
