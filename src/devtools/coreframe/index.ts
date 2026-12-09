import { registerAction } from '../../actions/index.js'
import type { DevtoolsModule } from '../index.js'
import { isRecord } from '../protocol.js'
import { coreframeStatusAction } from './action-id.js'
import { readCoreframeStatus } from './status.js'
import { type CoreframeDevHotContext, readViteStatus } from './vite.js'

export type { CoreframeDevHotContext } from './vite.js'

/** Adds the Dev tab to the DevTools workspace. */
export const devtoolsModule: DevtoolsModule = {
  tabs: new URL('./tabs.js', import.meta.url),
}

/**
 * Registers the managed status action in an inspected development web app.
 * Pass the app origin for the Go control server or the Vite hot context.
 */
export function registerCoreframeDevStatus(
  source: string | CoreframeDevHotContext,
) {
  if (process.env.NODE_ENV !== 'development') {
    return () => {}
  }

  const { dispose } = registerAction({
    id: coreframeStatusAction,
    title: 'Read managed dev status',
    description: 'Reads the Coreframe development supervisor status.',
    effects: { summary: 'Reads development status.' },
    execution: { timeoutMs: 7_000, retryable: true },
    result: {
      fields: {
        mode: { type: 'string' },
        commit: { type: 'string' },
        phase: { type: 'string' },
        failedChecks: { type: 'integer', minimum: 0 },
      },
    },
    async run(_input, { signal }) {
      try {
        const status =
          typeof source === 'string'
            ? await readCoreframeStatus(source, signal)
            : await readViteStatus(source, signal)

        if (
          !isRecord(status) ||
          typeof status.mode !== 'string' ||
          !['error', 'managed', 'unmanaged', 'waiting'].includes(status.mode)
        ) {
          throw new Error('Invalid Coreframe status.')
        }

        const checks = isRecord(status.checks)
          ? status.checks.commands
          : undefined

        const failedChecks = Array.isArray(checks)
          ? checks.filter(
              (check) => isRecord(check) && check.status === 'failed',
            ).length
          : 0

        const phase = isRecord(status.setupFailure)
          ? status.setupFailure.stage
          : isRecord(status.operation)
            ? status.operation.phase
            : undefined

        return {
          mode: status.mode,
          commit:
            typeof status.currentCommit === 'string'
              ? status.currentCommit.slice(0, 12)
              : '',
          phase: typeof phase === 'string' ? phase : '',
          failedChecks,
        }
      } catch {
        throw new Error('Coreframe managed status is unavailable in this app.')
      }
    },
  })

  return dispose
}
