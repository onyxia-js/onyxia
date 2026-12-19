import { createElement, createRoot, hydrateRoot } from 'octane'
import { createPinnedProxyStore, PinnedProxyScope, usePinnedProxy } from '@onyxia-js/octane/valtio'
import { calls, component, form, state } from './app'
import { createStateStore } from '@json-render/core'
import { Swap } from '@onyxia-js/octane/polish'
import { DataGrid } from '@onyxia-js/octane/data-grid'
import { TextInput, Field, Slider, XYPad, Accordion } from '@onyxia-js/octane/controls'
import { ScrollRow, ScrollView, Draggable } from '@onyxia-js/octane/interaction'
import { onyxiaRegistry } from '@onyxia-js/octane/json-render'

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

const store = createStateStore({ on: true })
const input = createRoot(document.querySelector('#input')!)
const control = createRoot(document.querySelector('#switch')!)

Object.assign(window, { store })
input.render(() =>
  createElement(Field, {
    label: 'Name',
    description: 'Full name',
    children: createElement(TextInput, {
      defaultValue: 'abc',
      onValueChange(value: string) {
        Object.assign(window, { value })
      },
    }),
  }),
)

control.render(() =>
  createElement(onyxiaRegistry.Switch, {
    store,
    element: { type: 'Switch', props: { checked: { $bindState: '/on' }, label: 'Alerts' } },
  }),
)

createRoot(document.querySelector('#slider')!).render(() =>
  createElement(Slider<number>, {
    label: 'Zoom',
    defaultValue: 5,
    onValueChange(value: number) {
      Object.assign(window, { zoom: value })
    },
  }),
)

createRoot(document.querySelector('#grid')!).render(() =>
  createElement(DataGrid<{ name: string }>, {
    label: 'Users',
    height: 180,
    rowHeight: 40,
    options: {
      data: [{ name: 'Beth' }],
      columns: [{ id: 'name', header: 'Name', accessorFn: (row: { name: string }) => row.name }],
    },
  }),
)

createRoot(document.querySelector('#pad')!).render(() =>
  createElement(XYPad, {
    label: 'Position',
    xAxis: { min: 0, max: 10, step: 1 },
    yAxis: { min: 0, max: 10, step: 1 },
    onValueChange(point: { x: number; y: number }) {
      Object.assign(window, { point })
    },
  }),
)

createRoot(document.querySelector('#accordion')!).render(() =>
  createElement(Accordion, {
    sections: [{ value: 'more', title: 'Details', children: 'More information' }],
  }),
)

const swap = createRoot(document.querySelector('#swap')!)
function show(value: string) {
  swap.render(() => createElement(Swap, { value, children: value }))
}

show('Initial')
Object.assign(window, { show })

const interactions = document.createElement('section')

document.body.appendChild(interactions)
createRoot(interactions).render(() =>
  createElement(
    'div',
    null,
    createElement(Draggable, {
      children: 'Drag sideways',
      onDrag: (x: number) => {
        interactions.dataset.drag = String(x)
      },
      onReturn: () => {
        interactions.dataset.returned = 'yes'
      },
    }),
    createElement(ScrollView, {
      onScroll: (y: number) => {
        interactions.dataset.scroll = String(y)
      },
      children: Array.from({ length: 32 }, (_, i) =>
        createElement(ScrollRow, { key: i, children: 'Stop ' + i }),
      ),
    }),
  ),
)
