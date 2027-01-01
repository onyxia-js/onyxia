# Onyxia DevTools

Onyxia DevTools is a desktop app for inspecting and debugging One apps. View logs, inspect styles, trigger actions, and adjust app settings in real time.

Use [Gallery](docs/gallery.md) to browse and export agent-captured screenshots and videos in a separate desktop window.

## Platform support

- **macOS** — Run the desktop app on Apple Silicon with macOS 26 or later.
- **Linux** — The experimental viewer requires a source build of One. It has been tested on x86_64 with Wayland.
- **Web** — The browser preview shows the DevTools interface with sample data. For live inspection, pair the desktop app with the [web sandbox](#connect-a-sandbox).
- **iOS and Android** — The native sandboxes run without DevTools pairing.

See [desktop distribution](docs/desktop-distribution.md) for build checks and release prerequisites.

## Use the package

Install `@onyxia-js/devtools` alongside One and Onyxia in the app you want to inspect. To build the package locally, run `bun install --frozen-lockfile` and `bun run build` at the Onyxia root, then run `bun pm pack` in `devtools/`, then install the resulting tarball in your app.

If you're migrating from `onyxia/devtools`, replace that prefix with `@onyxia-js/devtools` and keep each import suffix.

Use the [plugin](src/README.md) to select [workspace](src/workspace/README.md) and [Styles](src/styles/README.md) contributions. In the inspected app, enable instrumentation and connect the [bridge](src/bridge/README.md). For element picking, add the [web inspector](src/bridge/web/README.md).

```ts
// one.config.ts in the inspected app
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        instrumentation: ['@onyxia-js/devtools/workspace', '@onyxia-js/devtools/styles'],
      }),
    ],
  },
}
```

In the viewer, register [custom tabs](src/ui/README.md) with `panels`. Use `modules` to enable both capabilities in a combined app.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

const viewer = devtoolsPlugin({ panels: ['@onyxia-js/devtools/workspace', '@onyxia-js/devtools/styles'] })
```

## Architecture

The inspected app sends data through the bridge to a local Bun relay. The relay connects the app to the desktop viewer and forwards commands back to the app. The macOS and Linux viewers use the package's public `@onyxia-js/devtools/ui/macos` and `@onyxia-js/devtools/ui/linux` entry points, respectively.

The [sandbox launcher](scripts/devtools-sandbox.ts) demonstrates pairing. The Bun relay scopes tickets to the inspected origin. Keep the panel grant private. Discovery records and messages must match the current protocol version.

```ts
import { startDevtoolsRelay } from '@onyxia-js/devtools/relay'
import { protocolVersion } from '@onyxia-js/devtools/protocol'

const relay = startDevtoolsRelay('http://127.0.0.1:3000')
const discovery = {
  v: protocolVersion,
  instanceId: crypto.randomUUID(),
  project: "Example",
  endpoint: relay.endpoint,
  panelGrant: relay.panelGrant,
}
const ticket = relay.createTicket()
// Pass the ticket to the inspected app. Stop the relay when the session ends.
await relay.stop()
```

## Run the macOS app

With Bun and the One CLI installed, start at the Onyxia root.

```sh
bun install --frozen-lockfile
bun run build
cd devtools
bun run dev
```

## Connect a sandbox

On the **Connect an app** screen, choose **Copy**. In a second terminal, run the copied command from `devtools/`. The launcher starts One and the local relay and opens a paired sandbox tab.

```sh
bun run sandbox
```

Wait for **Relay connected** below the counter. This confirms the tab has paired, even if the desktop viewer is closed. If you see **Local only** or **Pairing unavailable**, use the launcher above to open a fresh tab. Local controls remain usable while the tab reconnects.

The window opens a single connected session automatically. If several apps are connected, choose one from the list. Use **Sessions** to switch apps. If all sessions share a project, the menu shows the platform and adds a short ID for duplicates. Type the first letter of a visible label to cycle through matches and press Enter to switch. To compare logs, open **Logs** and switch apps from the session menu in the header. When you switch live apps or an app reconnects, the viewer keeps the active tab and clears filters and unfinished edits.

For text tweaks, press Shift+Enter for a new line, Enter to apply or Escape to discard the draft.

In **Tweaks**, click **Increase Step** once. In **Actions**, click **Run** next to **Increment**. The sandbox should show `Count 2`. Its step size follows the live tweak. Turn on **Emphasize count**, then choose **Revert step** to reset only the step size. **Unmount counter** removes the live controls and the Increment command. **Mount counter** registers them again with a fresh count.

In **Filter tweaks** and **Filter actions**, combine words from the group and item name in any order. For example, `radius appearance` finds Corner radius in the sample Appearance group. Actions also match command IDs. Cmd+F or Ctrl+F focuses the active panel’s filter and selects its query, including when focus is in the project header. Press Down in **Filter actions** to focus the first available match without running it. In the list, use Up, Down, Home and End to move between available commands. Press Enter to activate the focused row. Rows with a play icon run immediately. Rows with a wrench open a form. These icons stay visible beside drafts and past results.

Use **Back to actions** or Escape to return to the same row with the filter intact. Both the live viewer and sample actions keep drafts. In live and component preview commands, text fields expand as you type and preserve line breaks when you paste or run an action. After a failed run, editing the input changes the row from **Failed** to **Draft**. The previous failure stays in **Results**. In the sample viewer, switch sessions and return to reopen a draft.

If the app changes a text, number, switch or menu default while you edit, your form keeps its values. **Discard draft** applies the latest defaults. Changes to field types or available options reset the editor.

When an action returns data, open **Details** and choose **Copy result**. This copies just the returned data. For a failed action, choose **Copy result** beside the error to copy its message. Open **Results** to revisit the latest result for an action. When actions share a name, the menu shows the group or, within the same group, the command ID.

In **Sessions**, confirm the paired sandbox is listed. Open **Logs**, then run `console.warn('DevTools log check')` in the paired browser tab's console and search for `check warn DevTools`. Each word can match the time, level or message in any order. Reload the paired tab to reconnect to its session with fresh app state.

Tab enters the list at the latest record or the first search result. Tab again to leave the list. Returning restores the last focused row until you change the search. **Jump to latest logs** focuses the newest record and keeps your selection.

With a log row focused, use Up and Down to move between visible records, or Home and End to reach the first and last. Hold Shift to extend the selection. Escape deselects the rows. In the search field, Up and Down cycle through matches and Enter shows the selected record in context.

## Preview and test

From `devtools/`, run the web preview with sample data. The **Preview** badge identifies this mode. Each sample session keeps its own edits until you reload the page. In **Tweaks**, enter nonnegative numbers for **Card spacing** and **Corner radius**. If a filter hides an invalid field, **Save in preview** reveals it and keeps your other edits. Open **Accent color** to change the color or opacity. After **Save in preview**, reverting a later edit restores the saved swatch.

In **Styles**, enter `12px gap` in **Filter properties** to find a property by name and value. The matching rows stay in place while you edit. Change the query to search the new values. Clear the filter to see the other sections again. Select **Add property** and enter a name and value. Enter moves to the missing field or submits when both fields are filled. Use Shift+Enter in the value field for a line break. The draft stays with the selected element when you switch elements or sessions. Choose **Add** or **Update** to include it in **Save in preview**, or press Escape to cancel it.

```sh
bun run web
```

Run the checks from `devtools/`. The test command builds the package and runs Bun, headless One and headless Chromium tests in the background, including the paired live check. The viewer tests use controlled sessions for switching, disconnecting and routing actions. The paired check uses a real relay. Use `bun run test:web` to repeat just the Chromium tests after a build.

```sh
bun run check
bun run test
```

After building DevTools, run just the viewer, Gallery or component preview host checks in a background browser from `devtools/sandbox/`.

```sh
bun one test --target web tests/viewer.one.test.ts
bun one test --target web tests/gallery.one.test.ts
bun one test --target web tests/host.one.test.ts
```

To [review DevTools in its own Gallery](docs/gallery.md#review-devtools-in-gallery), run the inspector journey in both appearances. In desktop DevTools, choose **Open Gallery**. Stop the server before running the desktop tests.

```sh
bun run gallery:capture
bun run gallery:serve --appearance dark
```

To repeat the paired browser test after a build, run the following command. It starts an isolated development server and a temporary relay, checks both directions of the connection with Chromium, then stops both. Running desktop viewers do not discover the test relay.

```sh
bun run test:paired
```

Run the native macOS tests separately when you can give them desktop focus. They open real windows and can interrupt typing. This builds and exercises the desktop viewer, Gallery and a temporary component preview app. The desktop runner needs Accessibility access. Stop any running sandbox relays and Gallery server first. The tests use desktop discovery and serve a fixture catalog on port 47831.

```sh
bun run test:macos
```

To try the sandbox on a mobile device, run one of these commands from `devtools/`.

```sh
bun run sandbox --target ios-simulator
bun run sandbox --target android
```

Both targets launch native apps. `ios-simulator` uses the configured iPhone 18 Pro simulator and supports live reload. `android` builds a debug APK, installs it with ADB, and launches it on a single USB-connected Android device. The Android build requires an Android-capable One CLI on x86_64 Linux with the Android SDK, NDK, and Java installed.

## Review a mockup in a browser

Create a draft in `temp/mockups/` under the One app root. Ignore `/temp/mockups/` in Git. Keep reusable examples near their components and keep both kinds of preview outside routes and production imports. The default scan discovers both. Apps with custom preview globs must include `temp/mockups/**/*.preview.tsx`.

### Substitute application services

Enable previews in `one.config.ts`. Map an extensionless app-relative module path or exact package specifier to a replacement file. The standalone preview plugin redirects imports before module evaluation, including imports from nested components. Ordinary app builds keep the original module.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        root: import.meta.dir,
        modules: ['@onyxia-js/devtools/preview'],
        previews: { mocks: { './app/checkout': './mocks/checkout.ts' } },
      }),
    ],
  },
}
```

Keep the public contract in the app. Use a type-only import in the mock so it cannot start the real service. The [checkout fixture](sandbox/mocks/checkout.ts) uses this pattern with a reactive singleton.

```ts
// app/checkout.ts
export interface Checkout {
  placeOrder(): Promise<string>
}

export const checkout: Checkout = {
  async placeOrder() {
    return (await fetch('/orders', { method: 'POST' })).text()
  },
}
```

```ts
// mocks/checkout.ts
import type { Checkout } from '../app/checkout'

let count = 0
export const checkout: Checkout = {
  async placeOrder() {
    return 'Simulated order ' + ++count
  },
}
```

Use consistent imports. A mapping for `./app/checkout` matches relative imports of that path with or without a JS or TS extension. Package aliases, directory index imports and platform-specific paths may need separate mappings. Restart after changing plugin options. A missing configured replacement fails the preview build. Unmapped imports, setup files and effects can still run real code. Share only trusted drafts and isolate storage, credentials and external traffic separately.

### Compose real components

The app component imports its usual singleton. In this example the preview supplies a callback to receive the order number.

```tsx
// components/Buy.tsx
import { checkout } from '../app/checkout'

export function Buy({ onOrder }: { onOrder: (receipt: string) => void }) {
  return <button onClick={async () => onOrder(await checkout.placeOrder())}>Order</button>
}
```

Export one named component per variant. Use `data-preview-component` on existing markup to label app components in **Inspect**. Register local actions in an effect and log simulated events with `usePreview()`. Return the cleanup from `register`.

```tsx
// temp/mockups/Checkout.preview.tsx
import { useEffect, useState } from 'react'
import { usePreview } from '@onyxia-js/devtools/preview'
import { Buy } from '../../components/Buy'

function Draft({ review }: { review: boolean }) {
  const scope = usePreview()
  const [message, set] = useState('')
  const [ready, confirm] = useState(!review)
  useEffect(() => scope.register('Decline', () => set('Payment declined')), [scope])
  return (
    <section>
      {ready ? (
        <div data-preview-component="Buy">
          <Buy onOrder={receipt => { set(receipt); scope.log(receipt) }} />
        </div>
      ) : <button onClick={() => confirm(true)}>Review total</button>}
      <p>{message}</p>
    </section>
  )
}

export function Direct() { return <Draft review={false} /> }
export function WithReview() { return <Draft review /> }
```

### Open and revise the draft

Run the first command to compare both variants or the second to open just one. The CLI opens the default browser or updates a connected review tab and prints its URL after the requested examples mount. A missing export, render failure or timeout returns an error.

```sh
bun run onyxia-preview open temp/mockups/Checkout.preview.tsx
bun run onyxia-preview open temp/mockups/Checkout.preview.tsx --export WithReview
```

Each browser canvas has its own iframe, React tree, CSS, preview setup and module instances. Click **Order** in both variants. Each starts with simulated order 1. Select a canvas and use **Inspect → Decline** to change just that example. Click **Buy** in the component list to highlight it in the canvas. Change width, height or appearance in the footer. Reset one example or all to recreate their frames. Same-origin cookies and persistent storage remain shared. Browser previews use One web rendering.

The local server stays available for edits in this app directory. Closing a tab leaves the server running. Stop it from the same directory. Use `serve` for a foreground host when debugging startup.

```sh
bun run onyxia-preview stop
bun run onyxia-preview serve
```

In this repository, build both packages and run the [checkout comparison](sandbox/examples/Checkout.preview.tsx) from the root. Run the browser test with the sandbox dependencies and Playwright Chromium installed, or set `CHROME_PATH` to a local Chrome executable.

```sh
bun run build
bun run --cwd devtools build
(cd devtools/sandbox && bun ../dist/preview/cli.js open examples/Checkout.preview.tsx)
bun run --cwd sandbox test:mockups
```

## Component previews on macOS

Run `bun run preview` in `devtools/` to open the sandbox examples in a separate One window. You can leave the sandbox and DevTools viewer running. The preview process needs no relay or pairing.

### Add previews to a One app

1. Install Devtools and its required TypeScript peer with `bun add -d @onyxia-js/devtools typescript@^6.0.3`. Keep One, React and Onyxia installed in the app. Use the same Bun and One CLI you use for native development.
2. Add the preview module to the plugin in the app's `one.config.ts`.

   ```ts
   import { devtoolsPlugin } from '@onyxia-js/devtools'

   export default {
     bun: {
       plugins: [
         devtoolsPlugin({
           modules: [
             '@onyxia-js/devtools/workspace',
             '@onyxia-js/devtools/styles',
             '@onyxia-js/devtools/preview',
           ],
         }),
       ],
     },
   }
   ```

3. Create `components/Avatar.preview.tsx` beside your component, outside the routes directory.

   ```tsx
   import { Avatar } from './Avatar'

   export function Default() {
     return <Avatar name="Alice" />
   }

   export function LongName() {
     return <Avatar name="Alexandria Montgomery" />
   }
   ```

4. From the app directory, run `bun run onyxia-preview`. Select **Avatar · Compare** to mount both examples. Click a canvas or its title to inspect it. Press Cmd+F or Ctrl+F to focus toolbar search and select the current query. **Compare** appears for components with multiple examples. It shows the whole group and scrolls the inspected example into view. If your search hides that example, **Compare** starts on the first match. Paste a source path or export name, or combine words like `label save button` in any order. From search, press Down to focus the first matching example or Enter to open it. In the component list, use Up, Down, Home and End to browse without changing the canvas. Press Enter to open the focused item. Press Escape in the search field or click **Clear search** to restore the list without resetting the canvas. Stop the launcher with Ctrl+C.

### Compare examples

Each card has its own props, React state, actions, logs and tweak store. Choose **Clear logs** beside **Logs** to remove messages from the selected card while keeping its state and edits. The window follows macOS appearance.

- **Width**, **Height**, **Light** and **Dark** apply to every canvas. Comparison starts at 300 px per canvas unless you set a width.
- **Fit width** starts enabled and narrows oversized frames to the available space. Responsive content can reflow. The width field shows the actual size. Toggle **Fit width** off to restore the requested width, or enter a new width to leave fit mode. Clear **Width** or **Height** to retype it. If you leave the field empty or below 1, press Enter or Escape, or leave the field to restore the last valid size.
- **Reset** in the inspector remounts the selected example. Use it to retry a failed example while keeping edits in the others. **Reset all** remounts the entire comparison.
- **Reload** regenerates the catalog for One's development server. A successful reload resets all examples.
- **Open source** opens the preview file in the macOS text editor. The footer shows the selected declaration line.

### Props, tweaks and providers

Use the optional helper for editable primitive props. If a prop causes a render error, correct it or choose **Revert** to retry the example with your other prop edits intact. The component determines the props type. Supply select choices explicitly for a union. Other strings, numbers and booleans get text, number and switch controls. Functions, elements and objects remain local.

```tsx
import { preview } from '@onyxia-js/devtools/preview'
import { Button } from './Button'

const button = preview(Button, { variant: ['primary', 'secondary'] })
export const Primary = button({ variant: 'primary', disabled: false, children: 'Save' })
export const Disabled = button({ variant: 'primary', disabled: true, children: 'Save' })
```

Use [`useTweak`](../src/tweaks/README.md) anywhere in the tree. Each card gets its own controls for primitive values, colors, XY coordinates, easing curves and springs. Try changing **Accent** or dragging **Offset** in one card, then choose **Revert Offset** to restore the original position.

```tsx
import { useTweak } from 'onyxia/tweaks'

export function Dot() {
  const accent = useTweak('#2563eb', { name: 'Accent', input: { type: 'color' } })
  const axis = { min: -40, max: 40, step: 1 }
  const offset = useTweak({ x: 0, y: 0 }, {
    name: 'Offset',
    input: { type: 'xy', xAxis: axis, yAxis: axis },
  })

  return (
    <div style={{
      width: 24, height: 24, borderRadius: 12, backgroundColor: accent,
      transform: `translate(${offset.x}px, ${offset.y}px)`,
    }} />
  )
}
```

For comparison-safe actions and logs, call `const scope = usePreview()` from `@onyxia-js/devtools/preview`, then use `scope.log(message)` and register a handler in an effect that returns the cleanup from `scope.register(name, handler)`. Return a promise from the handler to keep its button busy until the work finishes. If it throws or rejects, the error appears beneath the button in that example. See [Counter](sandbox/components/Counter.preview.tsx) and [SaveButton](sandbox/components/SaveButton.preview.tsx).

Single-example mode lists window-wide Onyxia commands and Panda style calls recorded since you entered that example. After leaving a comparison, a cached component may show no styles until a style call runs again. In the Counter example, change **tone** to record the current class. Choose **Classes** on a style call to see the generated names. Use the copy button beside them to copy the full class list. Each preview includes up to 4 KiB of style calls and skips calls that do not fit in full. The inspector also shows console messages. In the sandbox, select **Counter → Interactive**. Choose **Set starting value**, enter `7` in **start** and choose **Run action**. Commands with inputs show required fields and defaults. Other commands run immediately. A disabled command shows its reason. The log pairs each command name with its outcome. Buttons and logs distinguish duplicate command names by group or command ID.

These APIs and module-level variables are process-wide. Avoid global mutable fixtures or duplicate global command registrations in comparison mode. Create providers inside the default wrapper in [preview.setup.tsx](sandbox/preview.setup.tsx) at the project root to give each card fresh context.

### Discovery and testing

The plugin scans `**/*.preview.tsx` under its root for uppercase named component exports. Reserve uppercase exports for examples. It reads syntax without executing fixtures. The launcher emits dynamic imports in a temporary `.onyxia-preview-*` One project. Selecting a card loads its module, including any module-level side effects. Bundling into separate chunks depends on One. Ordinary app builds never import this registry. Keep fixtures out of app imports and route discovery.

Set `previews: { include: ['components/**/*.preview.tsx', '../design-system/src/**/*.preview.tsx'] }` in `devtoolsPlugin` to replace the default. IDs use the relative path and export, such as `components/Avatar#LongName`. The launcher rescans every 1.2 seconds. Restart after changing configuration. The host reuses Bun plugins and has its own desktop routes and app settings. Use macOS-compatible imports.

Run `bun run test:preview` after building this package to exercise the sandbox window headlessly. In a consumer, `bun run onyxia-preview --test path/to/test.ts` runs a standalone [One test](scripts/preview-tests/window.ts) in the generated project. Pass `--test` first, followed by the file and any One options. `onyxia-preview --help` prints usage without loading your app. The generated test host rejects **Open source** requests so automated clicks cannot open an editor. Add `--target macos` to build and test a temporary native preview app. Supplying `--app` uses the specified bundle instead.

## Package releases

Onyxia and DevTools share a version and release tag. Install prereleases with `bun add -d @onyxia-js/devtools@beta`. Add release notes under the root [`.changelog/`](../.changelog). See [DevTools releases](../CONTRIBUTING.md#devtools-releases).
