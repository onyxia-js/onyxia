# @onyxia-js/octane

## What is this?

This is the experimental Octane edition of Onyxia. If you already use Onyxia,
keep the part of your import after `onyxia/` and swap in `@onyxia-js/octane/`.
The build follows the same source, version and public export map as Onyxia,
including every nested path. There is no root entry.

```ts
import { TextInput } from '@onyxia-js/octane/controls'
import { DataGrid } from '@onyxia-js/octane/data-grid'
```

## Use state in an Octane app

Use the local tarball with Octane 0.27.3 and the One version in the tarball's
peer dependencies. This example subscribes
to the fields the component reads.

```ts
import { cx } from '@onyxia-js/octane/cx'
import { proxy, readonly, useSnapshot } from '@onyxia-js/octane/valtio'
import { createForm } from '@onyxia-js/octane/valtio/form'
import { createElement } from 'octane'

const state = proxy({ saving: false })
const form = createForm({ initialValues: { name: 'Ada' } })

function Greeting() {
  const { saving } = useSnapshot(readonly(state))
  const name = form.useField('name')
  return createElement('p', { class: cx('greeting', saving && 'saving') }, name.value)
}
```

Use the default build in the browser. Enable the `octane-ssr` condition for server
rendering and import the renderer from `octane/server`, for example with
`bun --conditions=octane-ssr server.ts`. The server reads point-in-time snapshots.
The browser subscribes to updates after hydration.

## Bind a JSON Render control

Pass a store from `@json-render/core` to a registry component. A switch without
a writable binding stays disabled.

```ts
import { createStateStore } from '@json-render/core'
import { onyxiaRegistry } from '@onyxia-js/octane/json-render'
import { createElement } from 'octane'

const store = createStateStore({ alerts: true })

function Alerts() {
  return createElement(onyxiaRegistry.Switch, {
    store,
    element: { type: 'Switch', props: { label: 'Alerts', checked: { $bindState: '/alerts' } } },
  })
}
```

## Known limitations

- This is a web experiment. All 39 paths are import-tested in both modes. The
  runtime tests cover selected controls, JSON Render bindings, charts, grid
  rows, Valtio state and hydration. Many interactions remain untested.
- Native source files travel with the package. Camera, recorder, tray,
  shortcuts and other platform APIs still need a compatible One host.
  The package does not supply an Octane native renderer.
- The adapter uses public `one/gestures` and `one/values` entries. Octane cannot
  compile the entire `one/ui` entry, so the build reads individual controls,
  Focus, VirtualList, `platform/Scroll.js` and `skin/context.js` from One's
  private files. It also rewrites React imports, event access and Input's
  change handler. Recheck these assumptions when upgrading One. Motion
  bindings and native gestures need separate verification on each host.
- Use a bundler that supports CSS Modules and One's WebAssembly URL imports.
  Keep Bun plugins, the UnoCSS integration, the Panda CSS preset and the AI SDK
  adapter in build or server code. Install the optional peers for modules you use.
- The JSON Render registry accepts JSON Render elements and an explicit store.
  React providers and React renderer plugins are outside this integration.
