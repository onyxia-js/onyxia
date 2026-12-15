import { jsonSchema, tool, type Tool } from 'ai'
import {
  appCommandsRevision,
  listAppCommands,
  runAppCommand,
} from 'onyxia/app-commands/registry.js'

import { validateActionInput, type AppCommandField } from 'onyxia/app-commands/schema.js'

function fieldSchema(field: AppCommandField): Record<string, unknown> {
  const { fields, items, ...rest } = field

  return {
    ...rest,
    ...(fields && objectSchema(fields)),
    ...(items && { items: fieldSchema(items) }),
  }
}

function objectSchema(fields: Record<string, AppCommandField>) {
  const entries = Object.entries(fields)

  return {
    type: 'object' as const,
    properties: Object.fromEntries(entries.map(([key, field]) => [key, fieldSchema(field)])),
    required: entries.filter(([, field]) => field.default === undefined).map(([key]) => key),
    additionalProperties: false,
  }
}

/** Expose one registered command as an AI SDK tool. Approval defaults to true.
 * Rebuild the tool after the registry changes. Execution stays in this process.
 */
export function commandTool(
  id: string,
  options: { needsApproval?: boolean } = {},
): Tool<Record<string, unknown>, Record<string, unknown>> {
  const registryRevision = appCommandsRevision()
  const command = listAppCommands().find((entry) => entry.id === id)

  if (!command) {
    throw new Error(`Unknown app command: ${id}`)
  }

  const { input } = command

  return tool({
    description: command.description ?? command.title,
    needsApproval: options.needsApproval ?? true,
    strict: false,
    inputSchema: jsonSchema<Record<string, unknown>>(objectSchema(input?.fields ?? {}), {
      validate(value) {
        const checked = validateActionInput(input, value)

        return checked.ok
          ? { success: true, value: checked.value }
          : { success: false, error: new Error(checked.errors.join(', ')) }
      },
    }),
    async execute(args, { abortSignal }) {
      const outcome = await runAppCommand(id, args, { signal: abortSignal, registryRevision })

      if (outcome.status !== 'succeeded') {
        throw new Error(`Command ${id}: ${outcome.error?.code ?? outcome.status}`)
      }

      return outcome.result ?? {}
    },
  })
}
