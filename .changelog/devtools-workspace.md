---
hype: 72
---

### Pick web elements and catch startup logs in DevTools

In **Styles**, choose **Pick element** to inspect a web element’s selector and dimensions. In **Logs**, search startup messages by level, time or text. Reload the paired app and the viewer stays on Logs with a fresh filter. Choose **Show in context** to see what happened around a match. Enable both in your [development bridge](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md).

```ts
import { connectDevtoolsBridge, type DevtoolsBridgeOptions } from '@onyxia-js/devtools/bridge'
import { createWebDevtoolsInspector } from '@onyxia-js/devtools/bridge/web'

export function inspectDevelopmentApp(options: DevtoolsBridgeOptions) {
  return connectDevtoolsBridge({
    ...options,
    captureConsole: true,
    inspector: createWebDevtoolsInspector(),
  })
}
```

Try the [sample viewer](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#preview-and-test) from the repository. Search **Tweaks** for `radius appearance` to find Corner radius. **Actions** and **Tweaks** keep your drafts while you filter. Use Up and Down to browse actions without invoking them. Commands use labeled fields, lists and keyboard-friendly menus for nested inputs. Choose **Copy result** to copy returned data or a failure message. Command fields and live text tweaks preserve pasted line breaks. In a text tweak, press Shift+Enter to add a line and Enter to apply.

```sh
cd devtools
bun run web
```

In [Component Previews](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#component-previews-on-macos), compare examples side by side or open one to inspect its Panda CSS calls. Search for `Interactive` and choose **Counter · Compare** to bring that example into view. Press Enter in Search to open the first match and try **Set starting value**. Choose **Clear logs** to clear the card’s messages while keeping its state. From `devtools/`, choose the interactive window or run the same examples headlessly.

```sh
# Interactive macOS window
bun run preview

# Background checks only
bun run build && bun run test:preview
```

The preview inspector includes the live viewer’s color, XY, easing and spring editors. Add a [tweak](https://github.com/onyxia-js/onyxia/blob/main/src/tweaks/README.md) to try the color picker in a preview.

```tsx
import { useTweak } from 'onyxia/tweaks'

export function Label() {
  const color = useTweak('#2563eb', { name: 'Accent', input: { type: 'color' } })
  return <span style={{ color }}>Draft</span>
}
```

A preview action stays busy until its promise settles. If it fails, the error appears beside the action and you can retry it.

```tsx
import { usePreview } from '@onyxia-js/devtools/preview'
import { useEffect } from 'react'

function Report({ refresh }: { refresh: () => Promise<void> }) {
  const scope = usePreview()
  useEffect(() => scope.register('Refresh', refresh), [scope, refresh])
  return <span>Report</span>
}
```

[Review DevTools in Gallery](https://github.com/onyxia-js/onyxia/blob/main/devtools/docs/gallery.md#review-devtools-in-gallery). Capture a failed export and a successful retry with the same settings. Filter the results, open a screenshot and choose **Fit width** to read it at the window’s width.

```sh
bun run gallery:capture
bun run gallery:serve --appearance dark
```

#### Limitations

Open the viewer before pairing to receive the latest 32 console entries captured during startup. Sample edits last until the page reloads. The interactive component preview window requires macOS. DevTools skips style calls that exceed the available snapshot space to keep copied class lists complete.
