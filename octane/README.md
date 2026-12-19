# @onyxia-js/octane

Experimental Octane edition of Onyxia for web apps. The package exposes three subpaths and shares the source and version of Onyxia. Use Octane 0.27.3 with a TypeScript-aware bundler such as Bun.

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

The default export condition selects browser code. For SSR, enable the custom `octane-ssr` condition in the server build and use Octane's server renderer. For example, run `bun --conditions=octane-ssr server.ts`. Server components read point-in-time snapshots. The browser subscribes to updates after hydration.

The public API is experimental. The package has no root entry, React runtime dependency or native renderer support.
