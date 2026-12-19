import { createElement, createRoot, hydrateRoot } from 'octane'
import { createPinnedProxyStore, PinnedProxyScope, usePinnedProxy } from '@onyxia-js/octane/valtio'
import { calls, component, form, state } from './app'

const root = hydrateRoot(
  document.querySelector('main')!,
  createElement(component(createElement), null),
)

const context = createPinnedProxyStore<{ name: string }>()
function Pinned() {
  const a = usePinnedProxy(context, 'same', () => ({ name: 'first' }))
  const b = usePinnedProxy(context, 'same', () => ({ name: 'second' }))

  if (a !== b) {
    throw Error('Expected shared identity in PinnedProxyScope')
  }

  return createElement('span', null, form.useSnapshot().values.second)
}

const other = createRoot(document.querySelector('aside')!)

other.render(() =>
  createElement(PinnedProxyScope<{ name: string }>, {
    context,
    retainIds: ['same'],
    children: createElement(Pinned, null),
  }),
)

Object.assign(window, { calls, form, state, root })
