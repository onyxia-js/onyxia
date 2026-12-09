import { cx } from '../../cx/index.js'
import styles from '../ui/devtools.module.css'
import type { DevtoolsTab } from '../ui/contributions.js'
import { sessions } from '../workspace/demo.js'
import { PreviewStyles } from './PreviewStyles.js'
import { StyleCalls } from './StyleCalls.js'

export const devtoolsTabs: readonly DevtoolsTab[] = [
  {
    id: 'styles',
    label: 'Styles',
    icon: 'styles',
    Panel: (props) =>
      props.mode === 'live' ? (
        <div className={cx(styles.scroll, styles.liveScroll)}>
          <StyleCalls calls={props.session.snapshot.styles ?? []} />
        </div>
      ) : (
        <PreviewStyles
          session={
            sessions.find(({ id }) => id === props.sessionId) ?? sessions[0]
          }
        />
      ),
  },
]
