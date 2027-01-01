# DevTools Styles

Experimental. The API may change before release.

Element and Panda CSS inspection for running apps (tweaks, props, computed styles, captured style calls)

<!-- markdown-lint: context -->

Inspect Panda CSS `css()` calls from a connected development app. The Styles tab shows the source location and authored call. Choose **Classes** to see the latest generated names. Searching for a class reveals matching names automatically.

## Usage

### Inspect an element’s styles

When a connected app uses the [web inspector](../bridge/web/README.md), choose **Styles → Pick element** and click the element in the app. Press Escape in the app or the Styles panel to cancel a new pick and keep the previous selection. If a text or number tweak has unsaved changes, the first Escape discards that draft. DevTools shows registered **Tweaks** and **Props** above **Styles** when available. Combine property names and values in the filter. For example, `16px pad` finds padding set to 16px. If the element has classes from a captured Panda CSS call, the Styles section shows that call and its source location. Choose **Clear selection** to return to the previous CSS call search.

```ts
import {
  connectDevtoolsBridge,
  type DevtoolsBridgeOptions,
} from '@onyxia-js/devtools/bridge'
import { createWebDevtoolsInspector } from '@onyxia-js/devtools/bridge/web'

export function attachWebDevtools(options: DevtoolsBridgeOptions) {
  return connectDevtoolsBridge({
    ...options,
    inspector: createWebDevtoolsInspector(),
  })
}
```

## Setup

### Set up Panda and the styles plugin

In One, run `bunx panda build` with your existing Panda config and import the generated stylesheet. Run `bunx panda dev` to rebuild the stylesheet as sources change. Use the CLI path if your build rejects the `onLoad.defer` hook used by `@pandacss/bun`. [Panda CLI guide](https://panda-css.com/docs/get-started/cli) Add the Styles module to the DevTools app config to show the tab. Register the plugin in the inspected app to capture calls automatically in development and component previews, then connect it using the [DevTools bridge](../bridge/README.md). The plugin preserves each call and its result.

```ts
// one.config.ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins: [devtoolsPlugin({ modules: ['@onyxia-js/devtools/styles'] })],
  },
}
```

### Find the source of a style

Render a component that uses `css()`, then open **Styles** in the connected DevTools window. In **Filter CSS calls**, combine words from the source location, declaration and generated class. For example, `opacity padding` matches both properties in this component. When a class name explains a match, the call opens its class list. Choose **Classes** to expand any other call with generated names. Use the copy button beside the names to copy the full class list. DevTools keeps up to 64 call sites. Each live update includes up to 48 KiB of style calls, depending on the space left after app data. Calls that do not fit in full are skipped.

```tsx
import '../styled-system/styles.css'
import { css } from '../styled-system/css'

export function Card() {
  return (
    <section className={css({ padding: '4', _hover: { opacity: 0.8 } })}>
      Card
    </section>
  )
}
```

<!-- markdown-lint: context -->

The plugin recognizes `styled-system/css` imports, including relative and scoped paths. The example above uses a relative import.

## API reference

### Constants

#### `devtoolsModule`

Contributes the Styles panel and Panda CSS instrumentation to DevTools.

```ts
export const devtoolsModule: import('@onyxia-js/devtools').DevtoolsModule;
```
