import { subscribe } from 'valtio/vanilla'

const states = new WeakMap<object, object>()

/** Associate a controller with its private observable state. */
export function registerFormState(form: object, state: object) {
  states.set(form, state)
}

/** Subscribe to the controller state, falling back to its values for custom controllers. */
export function subscribeToForm(
  form: { values: object },
  listener: () => void,
) {
  return subscribe(states.get(form) ?? form.values, listener, true)
}
