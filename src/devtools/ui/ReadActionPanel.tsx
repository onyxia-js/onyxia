import { type ReactNode, useState } from 'react'
import type { DevtoolsTabProps } from './contributions.js'
import styles from './devtools.module.css'

type LiveProps = Extract<DevtoolsTabProps, { mode: 'live' }>

export function ReadActionPanel({
  actionId,
  label,
  unavailable,
  render,
  ...props
}: LiveProps & {
  actionId: string
  label: string
  unavailable: string
  render(result: Record<string, unknown>): ReactNode
}) {
  const action = props.session.snapshot.actions.find(
    ({ id }) => id === actionId,
  )

  if (!action?.availability.ready) {
    return (
      <p className={styles.empty} role="status">
        {unavailable}
      </p>
    )
  }

  return (
    <ReadAction
      key={
        props.sessions?.find(({ selected }) => selected)?.key ??
        props.session.id
      }
      send={props.send}
      actionId={actionId}
      label={label}
      render={render}
    />
  )
}

function ReadAction({
  send,
  actionId,
  label,
  render,
}: {
  send: LiveProps['send']
  actionId: string
  label: string
  render(result: Record<string, unknown>): ReactNode
}) {
  const [state, setState] = useState<
    | { type: 'idle' | 'pending' }
    | { type: 'error'; message: string }
    | { type: 'ready'; result: Record<string, unknown> }
  >({ type: 'idle' })

  async function read() {
    setState({ type: 'pending' })
    try {
      const outcome = await send({
        type: 'action.run',
        id: actionId,
        input: {},
      })

      if (outcome.ok && outcome.result) {
        setState({ type: 'ready', result: outcome.result })
      } else {
        setState({
          type: 'error',
          message: outcome.ok ? 'The app returned no result.' : outcome.message,
        })
      }
    } catch {
      setState({ type: 'error', message: 'Could not reach the connected app.' })
    }
  }

  return (
    <section className={styles.content}>
      <button
        type="button"
        className={styles.button}
        disabled={state.type === 'pending'}
        onClick={read}
      >
        {label}
      </button>
      <div role="status">
        {state.type === 'pending' && <p>Checking…</p>}
        {state.type === 'error' && <p>{state.message}</p>}
        {state.type === 'ready' && render(state.result)}
      </div>
    </section>
  )
}
