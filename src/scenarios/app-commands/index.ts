import {
  registerAppCommand,
  type AppCommandHandle,
  type AppCommandSpec,
} from 'onyxia/app-commands/index.js'

import {
  activateScenario,
  clearScenario,
  getScenarioSnapshot,
  listScenarios,
  resetScenario,
  subscribeScenarios,
} from 'onyxia/scenarios/index.js'

/** Expose scenario controls and a no-input command per registered scenario. */
export function registerScenarioCommands(): AppCommandHandle {
  const handles: AppCommandHandle[] = []
  const actions = new Map<string, AppCommandHandle>()
  let unsubscribe: (() => void) | undefined

  function dispose() {
    unsubscribe?.()
    for (const handle of actions.values()) {
      handle.dispose()
    }

    actions.clear()
    for (const handle of handles.splice(0)) {
      handle.dispose()
    }
  }

  function add(spec: AppCommandSpec) {
    handles.push(registerAppCommand({ group: 'Scenarios', ...spec }))
  }

  let previous: ReturnType<typeof listScenarios> | undefined
  function sync() {
    const catalog = listScenarios()

    if (previous === catalog) {
      return
    }

    previous = catalog

    const ids = new Set(catalog.map((item) => item.id))

    for (const [id, handle] of actions) {
      if (!ids.has(id)) {
        handle.dispose()
        actions.delete(id)
      }
    }

    for (const { id, title } of catalog) {
      if (!actions.has(id)) {
        actions.set(
          id,
          registerAppCommand({
            group: 'Scenarios',
            id: 'scenarios.run.' + id,
            title: 'Activate ' + title,
            execution: { cancellable: true },
            run: (_, { signal }) => activateScenario(id, signal),
          }),
        )
      }
    }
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
        scenarios: listScenarios().map((item) => ({
          ...item,
          active: getScenarioSnapshot().status === 'active' && item.id === getScenarioSnapshot().id,
        })),
      }),
    })

    add({
      id: 'scenarios.activate',
      title: 'Activate scenario',
      input: { fields: { id: { type: 'string' } } },
      execution: { cancellable: true },
      run: ({ id }, { signal }) => activateScenario(String(id), signal),
    })

    add({
      id: 'scenarios.reset',
      title: 'Reset scenario',
      execution: { cancellable: true },
      run: (_, { signal }) => resetScenario(signal),
    })

    add({ id: 'scenarios.clear', title: 'Clear scenario', run: () => clearScenario() })
    sync()
    unsubscribe = subscribeScenarios(sync)
  } catch (error) {
    dispose()
    throw error
  }

  return { dispose }
}
