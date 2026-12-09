import styles from './devtools.module.css'
import { Tabs } from 'one/ui'
import { useState } from 'react'
import { TabBar } from './Chrome.js'
import type { DevtoolsTabProps } from './contributions.js'
import { tabs } from './registry.js'

/** Renders the contributed tabs for the active session. */
export function WorkspaceTabs({
  visibleCount,
  ...context
}: (
  | ({ mode: 'live' } & Pick<
      Extract<DevtoolsTabProps, { mode: 'live' }>,
      'session' | 'send' | 'logs' | 'clearLogs' | 'sessions'
    >)
  | { mode: 'preview'; sessionId: string }
) & { visibleCount?: number }) {
  const available = tabs.filter(
    ({ modes }) => !modes || modes.includes(context.mode),
  )

  const [selection, select] = useState<string>()
  const selected =
    available.find(({ id }) => id === selection)?.id ?? available[0]?.id

  if (selected === undefined) {
    return (
      <p className={styles['dt-empty']} role="status">
        No DevTools tabs configured.
      </p>
    )
  }

  return (
    <Tabs.Root
      className={styles['dt-tabs']}
      value={selected}
      onValueChange={select}
    >
      <TabBar
        tabs={available}
        selected={selected}
        select={select}
        visibleCount={visibleCount}
      />
      {available.map(({ id, Panel }) => (
        <Tabs.Panel
          key={id}
          value={id}
          className={styles['dt-panel']}
          keepMounted
        >
          <Panel {...context} active={selected === id} />
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  )
}
