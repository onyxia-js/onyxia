import {
  registerAppCommand,
  type AppCommandHandle,
  type AppCommandSpec,
} from 'onyxia/app-commands/index.js'

import type { ScenarioRuntime } from 'onyxia/scenarios/index.js'

/** Expose the runtime through four development commands. Dispose the commands separately from clearing the runtime. */
export function registerScenarioCommands(runtime: ScenarioRuntime): AppCommandHandle {
  const handles: AppCommandHandle[] = []
  function dispose() {
    for (const handle of handles.splice(0)) {
      handle.dispose()
    }
  }

  function add(spec: AppCommandSpec) {
    handles.push(registerAppCommand({ group: 'Scenarios', ...spec }))
  }

  try {
    add({
      id: 'scenarios.list',
      title: 'List scenarios',
      result: {
        fields: {
          scenarios: {
            type: 'array',
            items: {
              type: 'object',
              fields: {
                id: { type: 'string' },
                title: { type: 'string' },
                active: { type: 'boolean' },
              },
            },
          },
        },
      },
      run: () => ({
        scenarios: runtime.scenarios.map((item) => ({
          ...item,
          active: item.id === runtime.activeId,
        })),
      }),
    })

    add({
      id: 'scenarios.activate',
      title: 'Activate scenario',
      input: { fields: { id: { type: 'string', enum: runtime.scenarios.map((item) => item.id) } } },
      execution: { cancellable: true },
      run: ({ id }, { signal }) => runtime.activate(String(id), signal),
    })

    add({
      id: 'scenarios.reset',
      title: 'Reset scenario',
      execution: { cancellable: true },
      run: (_, { signal }) => runtime.reset(signal),
    })

    add({ id: 'scenarios.clear', title: 'Clear scenario', run: () => runtime.clear() })
  } catch (error) {
    dispose()
    throw error
  }

  return { dispose }
}
