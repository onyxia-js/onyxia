import { cx } from '@onyxia-js/octane/cx'
import { onMount, proxy, readonly, useSnapshot } from '@onyxia-js/octane/valtio'
import { createForm } from '@onyxia-js/octane/valtio/form'

export const state = proxy({ count: 1, ignored: 0 })
export const form = createForm({ initialValues: { first: 'Ada', second: 'Grace' } })
export const calls = { renders: 0, mounts: 0, disposals: 0 }

onMount(state, () => {
  calls.mounts++
  return () => {
    calls.disposals++
  }
})

export function component<T>(h: (tag: string, props: { class: string }, text: string) => T) {
  return function App() {
    calls.renders++

    const { count } = useSnapshot(readonly(state))
    const first = form.useField('first')

    return h('p', { class: cx('counter', false) }, first.value + ' ' + count)
  }
}
