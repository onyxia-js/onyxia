# @onyxia-js/octane

## What is this?

This is the experimental Octane edition of Onyxia. If you already use Onyxia,
keep the part of your import after `onyxia/` and swap in `@onyxia-js/octane/`.
The build follows the same source as Onyxia,
including every nested path. The Octane package has its own release version. There is no root entry.

```ts
import { TextInput } from '@onyxia-js/octane/controls'
import { DataGrid } from '@onyxia-js/octane/data-grid'
```

## Start a One app

The package includes a One renderer, a router and a TypeScript showcase.
Use Bun and the One CLI matching the package’s One peer dependency.
Set `ONE_CLI` to the executable if it lives outside `~/.local/bin/one`.
From a fresh Bun project, run the following commands.

```sh
bun add @onyxia-js/octane@1.0.0-beta.10 one@$(npm view @onyxia-js/octane@1.0.0-beta.10 peerDependencies.one) octane@0.27.3
bunx onyxia-octane init
bunx onyxia-octane doctor
bunx onyxia-octane dev
```

Open the printed URL. The same four screens run in the browser, Android
Emulator and iOS Simulator. Change the sample identifiers in `one.config.ts`
before shipping your own app.

| Screen | What to try | Expected result |
| --- | --- | --- |
| Controls (`/`) | Toggle Alerts and check Daily digest | The count changes to 2 of 2 and the background changes color. |
| Text editing (`/edit`) | Enter a title and a two-line note, then tap Clear fields | The summary shows the title and line count, then returns to Untitled / 0 lines. |
| Drag, filter and scroll (`/next`) | Drag and release the card, filter by `32`, clear the filter and scroll | The card returns to center. One matching stop remains until you clear the filter and restore all 32. |
| Choices (`/choices`) | Select Week and SMS, then check News and Events | Progress reaches 100%. Reset topics clears the checks and leaves the period and delivery selection intact. |
| Motion (`/motion`) | Tap the card, drag sideways, then scroll the stations | The status changes from Tapped to Returned and tracks the first visible row. |
| Gallery (`/gallery`) | Open a dialog or bottom sheet | The image reports when it loads. Closing the panel keeps you on the same screen. |
| Media (`/media`) | Check permissions or select a video | Checking status never requests access. Play and pause a selected clip. |

Use Back to return to the controls. To test a direct entry on a native host,
open `octaneshared://edit` or `octaneshared://next`.

| Command | Output |
| --- | --- |
| `bunx onyxia-octane build` | Bun SSR server and browser assets in `dist/` |
| `bunx onyxia-octane android` | Android APK using One's native toolchain |
| `bunx onyxia-octane ios` | iOS Simulator app using One and Xcode |

For an existing app, wrap the default export of `one.config.ts` in
`octane({...})` from `@onyxia-js/octane/renderer` and extend
`@onyxia-js/octane/tsconfig` in `tsconfig.json`. The compiler selects
the Octane runtime for each target. Use `app/*.tsx` for routes.

```tsx
import { useState } from 'octane'
import { Switch } from '@onyxia-js/octane/controls'
import { Link } from '@onyxia-js/octane/router'

export default function Home() {
  const [enabled, setEnabled] = useState(false)
  return (
    <div>
      <Switch label="Alerts" checked={enabled} onCheckedChange={setEnabled} />
      <Link href="/next">Next</Link>
    </div>
  )
}
```

Use `useRouter().navigate(href)` or `useRouter().back()` inside event
handlers after reading the router during render. The router also exports
`Slot`, `useNavigation`, `useParams`, `useSearchParams` and `useLoader`.
Pass `serverURL` to `octane()` for a native loader server.

### Opening a native route

Set `app.scheme` in `one.config.ts`. The starter registers `octaneshared`,
so opening `octaneshared://next` launches the filter screen. If the app
is already open, the link pushes the screen onto the current stack.
An explicit `href` in `octane()` overrides the launch URL.

Android handles system Back at the root. On a deeper screen it pops the
route. For an in-app Back button, check `router.canGoBack()` first. The
starter uses `router.navigate('/', { replace: true })` when a direct link
left no previous screen. Only the configured custom scheme is supported
for incoming links. Verified HTTPS links and predictive transitions are
outside the current adapter.

## Styling a shared screen

The starter imports `home.module.css` on all three platforms. On native,
One compiles the stylesheet and the adapter installs it when the surface
starts. Use `className`, `id` and inline style objects on `div`, `span` and
`button`. Specify the layout you want on styled containers. Unstyled boxes
keep the starter’s equal-space layout.

```tsx
import { CheckboxInput } from '@onyxia-js/octane/controls'
import styles from './home.module.css'

<div className={styles.panel} style={{ gap: 12 }}>
  <CheckboxInput
    label="Daily digest"
    checked={digest}
    onChange={(event) => setDigest(event.currentTarget.checked)}
  />
</div>
```

Native `CheckboxInput` accepts text labels and descriptions, `defaultChecked`,
`indeterminate`, `disabled` and `readOnly`. The control announces its role
and state through One and displays the state in text. Its change event exposes
`target.checked` and `currentTarget.checked`. Custom indicators, browser
form submission and the full DOM event interface are unavailable on native.

## Choosing options

`RadioList`, `CheckboxList` and `SegmentedControl` share text options on all
three platforms. Pass `label`, `options` and either `defaultValue` or a controlled
`value` with `onValueChange`. The native renderer uses a checked accessibility
state for each choice and skips disabled options during arrow navigation.
The host owns Tab traversal. In particular, iOS uses UIKit’s keyboard settings.

```tsx
const [topics, setTopics] = useState<string[]>([])
const options = [{ label: 'News', value: 'news' }, { label: 'Events', value: 'events' }]
return (
  <div>
    <CheckboxList label="Topics" options={options} value={topics} onValueChange={setTopics} />
    <ProgressBar label="Topics selected" value={topics.length} max={options.length} showValue />
  </div>
)
```

Native `ProgressBar` displays a text status for an unknown total (`value={null}`).
The native choice rows support plain labels, optional descriptions and disabled
states. Custom option renderers, form submission and full visual customization
are web-only. Use `disabled` and `aria-label` on native buttons to describe actions.

## Editing text

Use `TextInput` or `TextArea` from `@onyxia-js/octane/controls` on web,
Android and iOS. Pass `value` with `onValueChange` for a controlled field.
Use `defaultValue` to let the editor manage the text.

```tsx
const [query, setQuery] = useState('')
return (
  <TextInput
    aria-label="Filter stops"
    placeholder="Filter stops"
    value={query}
    onValueChange={setQuery}
  />
)
```

Native refs provide `focus()`, `blur()` and a read-only `value`. Native
focus events expose that handle through `target` and `currentTarget`.
Use a string label or `aria-label` for the accessible name. Render any
visible captions separately. Native field frames, clear buttons, rich
labels and the full DOM event API are unsupported. Keyboard composition
and selection behavior still need testing with additional input methods.

## Scrolling and dragging

Import `Draggable`, `ScrollView`, `ScrollRow` and `VirtualList` from
`@onyxia-js/octane/interaction` on all three platforms. The
[interaction example](renderer/starter/app/next.tsx) demonstrates the components.
On native, Octane refs identify a mounted view and One owns the underlying
scroll node, pan recognizer and animated translation. On the web the same
components use a scroll container, pointer capture and a CSS transition.

`onScroll(y)` reports the vertical offset. `onDrag(x)` reports horizontal
displacement, clamped to 100 logical pixels in either direction. The card
returns to its origin over 320 ms by default. Set `returnDuration` in milliseconds
and use `onReturn()` for animation completion. A tap fires `onPress()`.

`ScrollView` mounts every child. For longer lists, use a fixed-height
[`VirtualList`](renderer/starter/app/motion.tsx) with stable string keys.
It mounts visible 52px rows plus `overscan` rows on either side (default 3).
Keep persistent state outside rows because scrolling can unmount them.

```tsx
<VirtualList
  items={stations}
  height={208}
  itemKey={station => station.id}
  renderItem={station => station.name}
/>
```

## Images, icons and overlays

Import `Image`, `Icon`, `Overlay`, `Dialog` and `Sheet` from
`@onyxia-js/octane/interaction`. The [Gallery](renderer/starter/app/gallery.tsx)
uses the same components on all three hosts.

- Give `Image` an explicit `width`, `height`, `alt` and `src`. The host resolves the
  source and calls `onLoad` or `onError`. Use a data URI for offline examples.
- `Icon` accepts a filled SVG path, `viewBox`, `size`, `color` and optional accessible
  `label`. Multi-path SVGs and stroke-based icons need conversion.
- Control a `Dialog` or `Sheet` with `open`, `title` and `onDismiss`. Web uses the
  browser's modal dialog. On native, put the overlay last in a full-screen
  container. It positions a panel over that container and listens for Android
  Back. Native panels lack focus trapping, background accessibility isolation,
  drag-to-dismiss and system sheet detents.

## Camera, recording and playback

Import `ImagePicker`, `AudioRecorder`, `Haptics` and `Video` from
`@onyxia-js/octane/media`. See the [Media screen](renderer/starter/app/media.tsx).
Set `native.app.imagePicker.camera` and `native.app.audio.microphone` in One
config to explain the permissions your app needs. Rebuild the native app
after changing these settings.

- `ImagePicker.launchCamera({ mediaTypes: 'videos' })` opens the system camera.
  Check `result.canceled` before reading `result.assets[0].uri`. Browsers can
  show a file picker. Camera permission there refers to the picker.
- From a user action, await `AudioRecorder.requestRecordingPermission()`.
  With a `granted` result, await `startRecording()`, then `stopRecording()`
  to get the URI, duration in milliseconds and byte size. The caller owns
  stopping the session. This uses One's recorder and its output format.
- Pass a URI, explicit dimensions and a `playing` boolean to `Video`. Reset
  playback on `onEnded` or `onError`. Codec and URI support depend on the host.
- `Haptics.selection()` dispatches native feedback. Web calls have no effect.

This entry covers picker-based capture. Live camera previews, frame processors,
custom PCM settings and desktop integrations remain outside the shared renderer.
Physical capture and tactile feedback need device verification. The native
video adapter depends on One recognizing `HTMLVideoElement` during linking.

## Use state in an Octane app

Use Octane 0.27.3 and the One version in the package’s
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

- On the web, all 39 Onyxia paths are import-tested in both modes. The
  runtime tests cover selected controls, JSON Render bindings, charts, grid
  rows, Valtio state and hydration. Many interactions remain untested.
- Native source files travel with the package. Camera, recorder, tray,
  shortcuts and other platform APIs still need a compatible One host.
- The experimental native renderer sends One transactions for text, flex
  containers, buttons, scrolling and gestures. Native `controls` supports
  `TextInput`, `TextArea`, `CheckboxInput`, `Switch`, `RadioList`,
  `CheckboxList`, `SegmentedControl` and `ProgressBar`. The switch displays a pressable
  On/Off label with switch accessibility state.
  Gesture composition is limited to the tap and horizontal pan in `Draggable`.
  Variable-height virtualization and other control imports are unsupported. Shared TypeScript declarations still describe web props.
- Native styling covers static, compiled stylesheets on supported boxes.
  Late stylesheet imports, dynamic rule injection and arbitrary DOM selectors
  are outside this adapter. Native editor and gesture wrappers retain their
  own sizing. Stylesheet registration depends on a private compiler path.
- Native verification covers Android Emulator and iOS Simulator. Hardware,
  assistive technologies, native loader networking, live reload and signed
  builds remain unverified. The CLI's dev server targets the browser.
- The compiler and routing integration depend on private One files. Keep
  the One CLI and npm version aligned and retest when either changes.
- The web adapter uses public `one/gestures` and `one/values` entries. Octane cannot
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
