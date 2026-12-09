// biome-ignore-all lint/suspicious/noExplicitAny: Preserve upstream Robot's public type signatures.
// biome-ignore-all lint/complexity/noBannedTypes: Preserve upstream Robot's generic defaults and constraints.

/** Collects the property keys of an object's string-keyed values. */
type NestedKeys<T> = T extends object
  ? {
      [P in keyof T]-?: P extends string ? keyof T[P] : never
    }[keyof T]
  : never

/** Collects top-level and nested keys from a state definition. */
type AllStateKeys<T> = NestedKeys<T> | keyof T

/** Describes the shape required of each state in a machine. */
type MachineStates<S = {}, F extends string = string> = {
  [K in keyof S]: {
    final: boolean
    transitions: Map<string, Transition<F>[]>
    immediates?: Map<string, Immediate<F>[]>
    enter?: any
  }
}

/**
 * Configures a callback that runs on every transition.
 */
export const d: {
  /** Runs before the service enters the destination state. */
  _onEnter?: OnEnterFunction<Machine<any>>
}

/**
 * The `createMachine` function creates a state machine. It takes an object of *states* with the key being the state name.
 * The value is usually *state* but might also be *invoke*.
 *
 * @param initial - Creates a machine that has *initial* as it's initial state.
 * @param states - An object of states, where each key is a state name, and the values are one of *state* or *invoke*.
 * @param context - A function that returns an object of extended state values. The function can receive an `event` argument.
 *
 * @featured
 */
export function createMachine<
  S extends MachineStates<S, F>,
  C = {},
  F extends string = string,
>(
  initial: keyof S,
  states: S,
  context?: ContextFunction<C>,
): Machine<S, C, AllStateKeys<S>>

/**
 * The `createMachine` function creates a state machine. It takes an object of *states* with the key being the state name.
 * The value is usually *state* but might also be *invoke*.
 *
 * @param states - An object of states, where each key is a state name, and the values are one of *state* or *invoke*.
 * @param context - A function that returns an object of extended state values. The function can receive an `event` argument.
 */
export function createMachine<
  S extends MachineStates<S, F>,
  C = {},
  F extends string = string,
>(states: S, context?: ContextFunction<C>): Machine<S, C, AllStateKeys<S>>

/**
 * The `state` function returns a state object. A state can take transitions, immediates, reducers and actions as arguments.
 * Reducers and actions run when the state is entered (but not on a transition from the state to itself).
 *
 * @param args - Any argument needs to be of type Transition, Immediate, Reducer or Action.
 *
 * @featured
 */
export function state<
  T extends ReadonlyArray<
    Transition<any> | Immediate<any> | Reducer<any, any> | Action<any, any>
  >,
>(...args: T): MachineState<ExtractTransitionOrImmediateTypes<T>[number]>

/**
 * A `transition` function is used to move from one state to another.
 *
 * @param event - This will give the name of the event that triggers this transition.
 * @param state - The name of the destination state.
 * @param args - Any extra argument will be evaluated to check if they are one of Reducer, Guard or Action.
 *
 * @featured
 */
export function transition<F extends string, C, E>(
  event: F,
  state: string,
  ...args: (Reducer<C, E> | Guard<C, E> | Action<C, E>)[]
): Transition<F>

/**
 * An `immediate` function is a type of transition that occurs immediately; it doesn't wait for an event to proceed.
 * This is a state that immediately proceeds to the next.
 *
 * @param state - The name of the destination state.
 * @param args - Any extra argument will be evaluated to check if they are a Reducer or a Guard.
 */
export function immediate<C, E>(
  state: string,
  ...args: (Reducer<C, E> | Guard<C, E> | Action<C, E>)[]
): Immediate<never>

/**
 * A `guard` is a method that determines if a transition can proceed.
 * Returning true allows the transition to occur, returning false prevents it from doing so and leaves the state in its current place.
 *
 * @param guardFunction - A function that receives context and the event and returns a boolean.
 *
 * @featured
 */
export function guard<C, E>(guardFunction?: GuardFunction<C, E>): Guard<C, E>

/**
 * A `reduce` takes a reducer function for changing the context of the machine. A common use case is to set values coming from form fields.
 *
 * @param reduceFunction - A function that receives context and the event and returns the next context.
 *
 * @featured
 */
export function reduce<C, E>(
  reduceFunction?: ReduceFunction<C, E>,
): Reducer<C, E>

/**
 * An `action` function takes a function that will be run during a transition. The primary purpose of using action is to perform side-effects.
 *
 * @param actionFunction - A function that receives context and the event. Robot discards its return value.
 */
export function action<C, E>(
  actionFunction?: ActionFunction<C, E>,
): Action<C, E>

/**
 * The `interpret` function takes a machine and creates a service that can send events into the machine, changing its states.
 * A service does not mutate a machine, but rather creates derived machines with the current state set.
 *
 * @param machine - The machine definition to interpret.
 * @param onChange - A callback that runs after a transition, including a transition back to the same state.
 * @param initialContext - The value passed to the machine's context initializer.
 * @param event - The event passed to the machine's context initializer.
 *
 * @featured
 */
export function interpret<M extends Machine, E>(
  machine: M,
  onChange?: InterpretOnChangeFunction<typeof machine>,
  initialContext?: M['context'],
  event?: { [K in keyof E]: any },
): Service<typeof machine>

/**
 * The `invoke` is a special type of state that immediately invokes a Promise-returning or Machine-returning function, or another machine.
 *
 * @param fn - Promise-returning function
 * @param args - Any argument needs to be of type Transition or Immediate.
 *
 * @featured
 */
export function invoke<C, T, E extends {} = any>(
  fn: (ctx: C, e?: E) => Promise<T>,
  ...args: (Transition<any> | Immediate<any>)[]
): MachineState<any>

/**
 * The `invoke` is a special type of state that immediately invokes a Promise-returning or Machine-returning function, or another machine.
 *
 * @param fn - Machine-returning function
 * @param args - Any argument needs to be of type Transition or Immediate.
 */
export function invoke<C, E extends {} = any, M extends Machine = any>(
  fn: (ctx: C, e?: E) => M,
  ...args: (Transition<any> | Immediate<any>)[]
): MachineState<any>

/**
 * The `invoke` is a special type of state that immediately invokes a Promise-returning or Machine-returning function, or another machine.
 *
 * @param machine - Machine
 * @param args - Any argument needs to be of type Transition or Immediate.
 */
export function invoke<M extends Machine>(
  machine: M,
  ...args: (Transition<any> | Immediate<any>)[]
): // fixme: this type isn't 100% correct, as it adds the child's transitions to the parent.
MachineState<GetMachineTransitions<M>>

/* General Types */

/** Initializes a service's context. */
export type ContextFunction<T> = (initialContext: T) => T

/** Returns whether a transition can run. */
export type GuardFunction<C, E> = (context: C, event: E) => boolean

/** Performs a side effect for a state or transition. */
export type ActionFunction<C, E> = (context: C, event: E) => unknown

/** Computes the next context from the current context and event. */
export type ReduceFunction<C, E> = (context: C, event: E) => C

/** Receives the service after a transition. */
export type InterpretOnChangeFunction<T extends Machine> = (
  service: Service<T>,
) => void

/** An event name or an object containing a type and optional payload. */
export type SendEvent<T extends string = string> =
  | T
  | { type: T; [key: string]: any }

/** Sends an event to a running machine. */
export type SendFunction<T extends string> = (event: SendEvent<T> & {}) => void

/**
 * This function is invoked before entering a new state and is bound to the debug
 * object. It is usable to inspect or log changes.
 *
 * @param machine - Machine
 * @param to - name of the target state
 * @param state - Context after the transition's reducers run.
 * @param prevState - Context before the transition's reducers run.
 * @param event - event provoking the state change
 */
export type OnEnterFunction<M extends Machine<any>> = <C = M['state']>(
  machine: M,
  to: string,
  state: C,
  prevState: C,
  event?: SendEvent,
) => void

/** An immutable machine definition with its current state. */
export type Machine<
  S extends MachineStates<S, F> = {},
  C = {},
  K = string,
  F extends string = string,
> = {
  /** Initializes the context when the machine is interpreted. */
  context: C
  /** The current state's name. */
  current: K
  /** State definitions keyed by name. */
  states: S
  /** The current state's name and definition. */
  state: {
    /** The current state's name. */
    name: K
    /** The current state's definition. */
    value: MachineState<F>
  }
}

/** A side effect attached to a state or transition. */
export type Action<C, E> = {
  /** The callback that performs the action. */
  fn: ActionFunction<C, E>
}

/** A context update attached to a state or transition. */
export type Reducer<C, E> = {
  /** The callback that computes the next context. */
  fn: ReduceFunction<C, E>
}

/** A condition attached to a transition. */
export type Guard<C, E> = {
  /** The callback that checks the condition. */
  fn: GuardFunction<C, E>
}

/** A state's configuration. */
export interface MachineState<F extends string> {
  /** Whether the state has no outgoing event or immediate transitions. */
  final: boolean
  /** Outgoing transitions grouped by event name. */
  transitions: Map<F, Transition<F>[]>
  /** Transitions eligible to run on entry. */
  immediates?: Map<F, Immediate<F>[]>
  /** Runs the state's entry behavior. */
  enter?: any
}

/** A path from the current state to a destination state. */
export interface Transition<F extends string> {
  /** The triggering event name, or null for an immediate transition. */
  from: F | null
  /** The name of the destination state. */
  to: string
  /** Conditions checked before taking the transition. */
  guards: any[]
  /** Context updates applied when the transition runs. */
  reducers: any[]
}

/** A running instance of a machine. */
export interface Service<M extends Machine> {
  /** The currently invoked child service, when present. */
  child?: Service<M>
  /** The machine with its current state. */
  machine: M
  /** The service's current context. */
  context: M['context']
  /** The callback notified when a transition completes. */
  onChange: InterpretOnChangeFunction<M>
  /** Sends an event to the service. */
  send: SendFunction<GetMachineTransitions<M>>
}

/** A transition taken on state entry without an external event. */
export type Immediate<F extends string> = Transition<F>

/** Detects when a type is any. */
type IsAny<T> = 0 extends 1 & T ? true : false

/** Extracts the state definitions from a machine. */
type GetMachineStateObject<M extends Machine> = M['states']

/** Maps each state to its statically known transition events. */
type GetTransitionsFromStates<S> = {
  [K in keyof S]: S[K] extends {
    transitions: Map<string, Array<Transition<infer F>>>
  }
    ? IsAny<F> extends true
      ? never
      : F
    : never
}

/** Forms a union of the statically known values of an object type. */
type ExtractNonAnyValues<T> = {
  [K in keyof T]: IsAny<T[K]> extends true ? never : T[K]
}[keyof T] & {}

/** Extracts the event names accepted by a machine. */
export type GetMachineTransitions<M extends Machine> = ExtractNonAnyValues<
  GetTransitionsFromStates<GetMachineStateObject<M>>
>

/** Extracts the event types from transitions in a tuple of state arguments. */
type ExtractTransitionOrImmediateTypes<T extends ReadonlyArray<unknown>> = {
  [K in keyof T]: T[K] extends Transition<infer V>
    ? V
    : T[K] extends Immediate<infer V>
      ? V
      : never
}
