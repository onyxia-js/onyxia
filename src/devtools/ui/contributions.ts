import type { ComponentType } from 'react'
import type { Command, Outcome, Session } from '../protocol.js'
import type { Icon } from './Icon.js'

/** Inputs passed to a contributed DevTools tab. */
export type DevtoolsTabProps = {
  /** Whether this panel is selected. Hidden panels retain their state. */
  active: boolean
} & (
  | {
      /** A connected development app. */
      mode: 'live'
      /** Current session and snapshot from the relay. */
      session: Session
      /** Send a command to this session. */
      send(command: Command): Promise<Outcome>
    }
  | {
      /** A fixture session in the web workspace. */
      mode: 'preview'
      /** Selected fixture session identifier. */
      sessionId: string
    }
)

/** One panel contributed to the DevTools workspace. */
export interface DevtoolsTab {
  /** Unique tab identifier. */
  id: string
  /** Visible tab label. */
  label: string
  /** Icon from the DevTools icon set. */
  icon?: Parameters<typeof Icon>[0]['name']
  /** Session modes where the panel is available. Defaults to both. */
  modes?: readonly DevtoolsTabProps['mode'][]
  /** Render the panel's content. */
  Panel: ComponentType<DevtoolsTabProps>
}
