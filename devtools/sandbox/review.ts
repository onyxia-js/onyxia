import type { Command, Outcome, Session } from '@onyxia-js/devtools/protocol'
import { boundary, defineScenario } from 'onyxia/scenarios'

const formats = ['PDF', 'CSV', 'Markdown']
const defaultFormat = 'PDF'

export function reviewSession(override: string | null): Session {
  return {
    id: 'studio',
    label: 'Web',
    snapshot: {
      actions: [
        {
          id: 'report.export',
          title: 'Export report',
          group: 'Reports',
          availability: { ready: true },
          input: {
            fields: {
              Name: { type: 'string' },
              Format: { type: 'string', enum: formats, default: override ?? defaultFormat },
              Charts: { type: 'boolean', default: true },
            },
          },
          execution: undefined,
          result: undefined,
        },
      ],
      tweaks: [
        {
          id: 'report.format',
          name: 'Default format',
          group: 'Reports',
          value: defaultFormat,
          override,
          input: { type: 'select', options: formats },
        },
      ],
    },
  }
}

// The review route never connects to a relay or writes a report.
export const send = boundary('studio.send', async (_command: Command): Promise<Outcome> => {
  throw new Error('Review scenario inactive')
})

export const retryExport = defineScenario({
  id: 'studio.retry-export',
  setup({ mock }) {
    let offline = true

    mock(send, (command) => {
      if ('id' in command && command.id === 'report.format') {
        if (command.type === 'tweak.revert') {
          return { ok: true }
        }

        if (
          command.type === 'tweak.set' &&
          typeof command.value === 'string' &&
          formats.includes(command.value)
        ) {
          return { ok: true }
        }
      }

      if (command.type !== 'action.run' || command.id !== 'report.export') {
        return { ok: false, message: 'Unknown command' }
      }

      if (offline) {
        offline = false
        return { ok: false, message: 'Export service offline.' }
      }

      return { ok: true, result: command.input }
    })
  },
})
