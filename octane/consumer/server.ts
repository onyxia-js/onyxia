import { createElement, renderToString } from 'octane/server'
import { calls, component } from './app'
import assert from 'node:assert/strict'
import { createStateStore } from '@json-render/core'
import { Chart } from '@onyxia-js/octane/charts'
import { Swap } from '@onyxia-js/octane/polish'
import { DataGrid } from '@onyxia-js/octane/data-grid'
import { TextInput, Field, Slider } from '@onyxia-js/octane/controls'
import { onyxiaRegistry } from '@onyxia-js/octane/json-render'

const tree = createElement(component(createElement), null)
const { html } = renderToString(tree)

if (calls.mounts || calls.disposals) {
  throw Error('A browser lifecycle hook ran during SSR')
}

console.log(html)

assert.match(
  renderToString(createElement(TextInput, { label: 'Name', defaultValue: 'abc' })).html,
  /value="abc"/,
)

assert.match(
  renderToString(
    createElement(Chart, {
      accessibilityLabel: 'Sales',
      type: 'bar',
      width: 120,
      height: 100,
      data: [{ x: 'Jan', y: 7 }],
    }),
  ).html,
  /aria-label="Sales"/,
)

assert.match(
  renderToString(
    createElement(onyxiaRegistry.Switch, {
      store: createStateStore({ on: true }),
      element: { type: 'Switch', props: { checked: { $bindState: '/on' }, label: 'Alerts' } },
    }),
  ).html,
  /aria-checked="true"/,
)

assert.match(
  renderToString(
    createElement(Field, {
      label: 'User',
      children: createElement('input', { name: 'user' }),
      invalid: true,
      error: 'Missing',
    }),
  ).html,
  /Missing/,
)

assert.match(
  renderToString(createElement(Slider<number>, { label: 'Zoom', defaultValue: 5 })).html,
  /role="slider"/,
)

assert.match(
  renderToString(
    createElement(DataGrid<{ name: string }>, {
      label: 'Users',
      height: 180,
      rowHeight: 40,
      options: {
        data: [{ name: 'Beth' }],
        columns: [{ id: 'name', header: 'Name', accessorFn: (row: { name: string }) => row.name }],
      },
    }),
  ).html,
  /Beth/,
)

assert.match(
  renderToString(createElement(Swap, { value: 'first', children: 'Initial' })).html,
  /Initial/,
)
