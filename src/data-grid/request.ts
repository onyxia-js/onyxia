import { useCallback, useEffect, useMemo, useState } from 'react'

import type { DataGridRequest } from './index.tsx'

/** Controls when the headless grid loader may run. */
export interface GridRequestOptions {
  /** Set false to cancel the current request and wait without clearing retained data. Defaults to true. */
  enabled?: boolean
}

/** Result of a headless request for grid data. */
export interface GridRequestResult<Data> {
  /** Last successful data, retained during loading and failure. */
  data: Data | undefined
  /** Current request state for DataGrid or app-owned status UI. */
  request: DataGridRequest
  /** Error from the current attempt, if it failed. */
  error: unknown
  /** Reloads the current query when enabled and cancels any superseded attempt. */
  reload: () => void
}

/**
 * Loads data for a query and retains the last successful result between attempts.
 * Keep the query identity and loader stable until the request inputs change.
 * The signal is aborted on replacement or unmount. Late results are ignored.
 */
export function useGridRequest<Query, Data>(
  query: Query,
  load: (query: Query, signal: AbortSignal) => Promise<Data>,
  errorMessage: string,
  { enabled = true }: GridRequestOptions = {},
): GridRequestResult<Data> {
  const [attempt, setAttempt] = useState(0)
  const runInputs = useMemo(
    () => ({ query, load, attempt, enabled }),
    [query, load, attempt, enabled],
  )

  const [settled, setSettled] = useState<{
    inputs: typeof runInputs
    outcome: { status: 'ready' } | { status: 'error'; error: unknown }
    data: Data | undefined
  }>()

  const reload = useCallback(() => {
    if (enabled) {
      setAttempt((value) => value + 1)
    }
  }, [enabled])

  useEffect(() => {
    if (!runInputs.enabled) {
      return
    }

    const controller = new AbortController()

    async function run() {
      try {
        const data = await runInputs.load(runInputs.query, controller.signal)

        if (!controller.signal.aborted) {
          setSettled({
            inputs: runInputs,
            outcome: { status: 'ready' },
            data,
          })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setSettled((previous) => ({
            inputs: runInputs,
            outcome: { status: 'error', error },
            data: previous?.data,
          }))
        }
      }
    }

    void run()
    return () => controller.abort()
  }, [runInputs])

  const outcome = settled?.inputs === runInputs ? settled.outcome : undefined

  return {
    data: settled?.data,
    request:
      outcome?.status === 'error'
        ? { status: 'error', message: errorMessage, retry: reload }
        : { status: outcome?.status ?? (enabled ? 'loading' : 'idle') },
    error: outcome?.status === 'error' ? outcome.error : undefined,
    reload,
  }
}
