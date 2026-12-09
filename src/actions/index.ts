export {
  /** Options for component-owned declarations and handlers. */
  type ActionHookOptions,
  /** Declare an action inline and attach its handler. */
  useAction,
  /** Attach a component-owned action handler. */
  useActionHandler,
  /** Attach a component-owned broadcast handler. */
  useEffectHandler,
} from "./hooks.js";
export {
  /** Attach an action handler directly. */
  attachActionHandler,
  /** Attach an effect handler directly. */
  attachEffectHandler,
  /** Declare an action independently of its handlers. */
  defineAction,
  /** Declare an effect that broadcasts to attached handlers. */
  defineEffect,
  /** Current declaration revision. */
  actionsRevision,
  /** Discover available declarations and their contracts. */
  listActions,
  /** Register an action and its handler together. */
  registerAction,
  /** Invoke an action or effect locally. */
  runAction,
  /** Install router integration for route-owned actions. */
  setActionNavigator,
} from "./registry.js";
export type {
  /** Schema for an individual input or result field. */
  ActionField,
  /** Supported schema field types. */
  ActionFieldType,
  /** Named input or result fields. */
  ActionFields,
} from "./schema.js";
export {
  /** Conditions that control dispatch availability. */
  type ActionAvailability,
  /** Context passed to a running handler. */
  type ActionContext,
  /** Action contract without a handler. */
  type ActionDeclaration,
  /** Definition and lifetime of an action. */
  type ActionDefinition,
  /** Disclosed effect categories. */
  type ActionEffects,
  /** Execution policy and metadata. */
  type ActionExecution,
  /** Structured handler failure. */
  type ActionFailure,
  /** Registration lifetime handle. */
  type ActionHandle,
  /** Options for attaching handlers directly. */
  type ActionHandlerOptions,
  /** Per-handler outcome. */
  type ActionHandlerOutcome,
  /** Discoverable declaration and availability. */
  type ActionInfo,
  /** Options for in-process dispatch. */
  type ActionInvocationOptions,
  /** Adapter for navigating to route-owned actions. */
  type ActionNavigator,
  /** Confirmed result of dispatch. */
  type ActionOutcome,
  /** Implementation of an action or effect. */
  type ActionRun,
  /** Action contract and handler. */
  type ActionSpec,
  /** Broadcast effect contract. */
  type EffectDeclaration,
  /** Definition and lifetime of an effect. */
  type EffectDefinition,
  /** Router failure with a structured code. */
  ActionNavigationError,
  /** Outcome reported by the navigator. */
  type ActionNavigationResult,
  /** Target platforms supported by the declaration. */
  type ActionPlatform,
} from "./types.js";
