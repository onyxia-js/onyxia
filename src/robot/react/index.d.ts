import type {
  Machine,
  SendFunction,
  Service,
  GetMachineTransitions,
} from 'onyxia/robot/index.js'

/**
 * Runs a Robot machine in a React component and re-renders on state transitions.
 * @param machine - The machine definition to interpret.
 * @param initialContext - The value passed to the machine's context initializer.
 * @returns The current state with context, the send function, and the service.
 *
 * @featured
 */
export function useMachine<M extends Machine>(
  machine: M,
  initialContext?: M['context'],
): [
  M['state'] & { context: M['context'] },
  SendFunction<GetMachineTransitions<M>>,
  Service<typeof machine>,
]
