import type { Command, Outcome, Session } from '@onyxia-js/devtools/protocol'
import { boundary, defineScenario } from 'onyxia/scenarios'

export const session: Session = {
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
            Format: { type: 'string', enum: ['PDF', 'CSV', 'Markdown'], default: 'PDF' },
            Charts: { type: 'boolean', default: true },
          },
        },
        execution: undefined,
        result: undefined,
      },
    ],
    tweaks: [],
  },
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
