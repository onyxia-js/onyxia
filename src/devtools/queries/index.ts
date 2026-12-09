import { registerAction } from '../../actions/index.js'
import type { DevtoolsModule } from '../index.js'
import { isRecord } from '../protocol.js'
import { queryHealthAction } from './action-id.js'

/** Adds the Queries tab to the DevTools workspace. */
export const devtoolsModule: DevtoolsModule = {
  tabs: new URL('./tabs.js', import.meta.url),
}

/** Registers a read-only health action in an inspected development app. */
export function registerQueryHealth(
  read: (signal: AbortSignal) => Promise<unknown>,
) {
  if (process.env.NODE_ENV !== 'development') {
    return () => {}
  }

  const { dispose } = registerAction({
    id: queryHealthAction,
    title: 'Check database query',
    description: 'Runs a read-only database probe and measures its latency.',
    effects: { summary: 'Runs a read-only database query.' },
    execution: { timeoutMs: 7_000, retryable: true },
    result: {
      fields: {
        ok: { type: 'boolean' },
        durationMs: { type: 'number', minimum: 0 },
      },
    },
    async run(_input, { signal }) {
      try {
        const result = await read(signal)

        if (
          isRecord(result) &&
          typeof result.ok === 'boolean' &&
          typeof result.durationMs === 'number' &&
          Number.isFinite(result.durationMs) &&
          result.durationMs >= 0
        ) {
          return { ok: result.ok, durationMs: result.durationMs }
        }
      } catch {
        // A failed request may contain driver or server details.
      }

      throw new Error('The database probe could not be reached.')
    },
  })

  return dispose
}
