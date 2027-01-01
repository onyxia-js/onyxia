# Changelog

## 1.0.0-beta.11 (2027-01-01)

### Compare component states in the browser and on macOS

Try two checkout flows side by side with separate in-memory carts. In the [browser mockup](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#review-a-mockup-in-a-browser), each named export gets its own module instances. Add this plugin to `one.config.ts` to replace the checkout service only in previews.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

const plugin = devtoolsPlugin({
  root: import.meta.dir,
  modules: ['@onyxia-js/devtools/preview'],
  previews: { mocks: { './app/checkout': './mocks/checkout.ts' } },
})
```

Open the [checkout draft](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#open-and-revise-the-draft) from your app directory.

```sh
bun run onyxia-preview open temp/mockups/Checkout.preview.tsx
# When finished
bun run onyxia-preview stop
```

In the [macOS preview window](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#component-previews-on-macos), open a single example to run commands with inputs and inspect Panda CSS classes. Try **Counter → Interactive** in the sandbox, set **start** to `7` in **Set starting value** and run it. **Clear logs** clears the messages while the counter stays at 7.

```sh
cd devtools
bun run preview
```

Try a [color tweak](https://github.com/onyxia-js/onyxia/blob/main/src/tweaks/README.md) and an async action in the same preview. **Refresh** stays busy until the promise settles. If it fails, the error appears beside the action so you can retry.

```tsx
import { usePreview } from '@onyxia-js/devtools/preview'
import { useTweak } from 'onyxia/tweaks'
import { useEffect } from 'react'

function Report({ refresh }: { refresh: () => Promise<void> }) {
  const color = useTweak('#2563eb', { name: 'Accent', input: { type: 'color' } })
  const scope = usePreview()
  useEffect(() => scope.register('Refresh', refresh), [scope, refresh])
  return <span style={{ color }}>Report</span>
}
```

#### Limitations

Browser canvases share same-origin storage and cookies. Unmocked services can still run. The native preview window requires macOS. Its inspector skips style calls that exceed the snapshot limit.

### Search startup logs and inspect web layouts in DevTools

Reload a paired app with **Logs** open to start a fresh search. Search by level, time or message, then choose **Show in context** to read the entries around a match. For layout issues, use **Styles → Pick element** to check a web element’s selector and dimensions. Enable both in your [development bridge](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md).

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

In the [sample viewer](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#preview-and-test), search **Tweaks** for `radius appearance` to find Corner radius. Filter **Actions** or **Tweaks** without losing a draft. In **Actions**, browse with Up and Down, paste multiline inputs and choose **Copy result** to share the response or error.

```sh
cd devtools
bun run web
```

#### Limitations

Open the viewer before pairing to receive up to 32 startup console entries. Sample edits last until the page reloads.

### Capture and review multi-step flows in Gallery

Use [`waitForAbsence`](https://github.com/onyxia-js/onyxia/blob/main/src/gallery/README.md#wait-for-a-sheet-to-close) to wait until the settings sheet disappears before tapping **Manage** again. This works even when the button stays visible behind the sheet.

```ts
import { gallery } from 'onyxia/gallery'

export default gallery('settings', {
  reopen: {
    kind: 'video', title: 'Reopen settings', open: '/',
    ready: { testId: 'settings-sheet' },
    play: [
      { tap: { button: 'Cancel' } },
      { waitForAbsence: { testId: 'settings-sheet' } },
      { tap: { button: 'Manage' } },
    ],
  },
})
```

To [review a failed export and its retry](https://github.com/onyxia-js/onyxia/blob/main/devtools/docs/gallery.md#review-devtools-in-gallery), run the DevTools example from the repository. Choose **Open Gallery**, search for `export` and open a screenshot. **Fit width** stays on as you step through the results.

```sh
cd devtools
bun run gallery:capture
bun run gallery:serve --appearance dark
```

#### Limitations

Drivers must implement `waitForAbsence` to replay this step. A missing or ambiguous scope cannot prove absence.

### Extract video posters on Android

Use [`onyxia/video-frame`](https://github.com/onyxia-js/onyxia/blob/main/src/video-frame/README.md) to extract an orientation-corrected JPEG from a finalized local video on Android. This includes decodable fragmented MP4s that report zero duration. The poster fits both bounds without enlarging smaller frames.

```ts
import { extractVideoFrame } from 'onyxia/video-frame'

async function poster(uri: string) {
  return extractVideoFrame({
    source: { uri },
    timeMs: 0,
    maxWidth: 640,
    maxHeight: 640,
    quality: 0.85,
  })
}
```

#### Limitations

Android requires a new native build and a readable local `file:` URL. The device must support the video codec. Android omits `actualTimeMs`.

### Customize playback buttons and preview seek times

[VideoControls](https://github.com/onyxia-js/onyxia/blob/main/src/video/README.md#use-icons-on-playback-buttons) can show your icons while keeping accessible button names. Omitted icons leave the text visible.

```tsx
import Play from 'icons:heroicons/play'
import Pause from 'icons:heroicons/pause'
import { VideoControls, type VideoController } from 'onyxia/video'

function ClipControls({ player }: { player: VideoController }) {
  return (
    <VideoControls
      player={player}
      labels={{ play: 'Play clip', pause: 'Pause clip' }}
      icons={{
        play: <Play width={18} height={18} aria-hidden />,
        pause: <Pause width={18} height={18} aria-hidden />,
      }}
    />
  )
}
```

For a custom timeline, connect the same player to [Slider](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#preview-a-timeline-position). Hover to see the time without seeking. `onTrackPreview` reports a fraction from 0 to 1 and sends `null` when the pointer leaves.

```tsx
import { Slider } from 'onyxia/controls'
import { useSnapshot } from 'onyxia/valtio'
import type { VideoController } from 'onyxia/video'
import { useState } from 'react'

function Timeline({ player }: { player: VideoController }) {
  const seek = player.getSeekProps(useSnapshot(player.state$))
  const [fraction, setFraction] = useState<number | null>(null)
  return (
    <>
      <Slider label="Position" {...seek} onTrackPreview={setFraction} />
      {fraction !== null && <output>{seek.format(fraction * seek.max)}</output>}
    </>
  )
}
```

#### Limitations

Hover requires pointer support. Pressing or dragging still changes the value, including on touchscreens.

### Keep plain fields readable across mixed themes

With `onyxia/reset` or `pandaReset`, text fields, textareas and selects use matching theme colors for text and background. That keeps light fields readable inside dark cards. To [match the card](https://github.com/onyxia-js/onyxia/blob/main/src/reset/README.md#keep-a-custom-field-surface), inherit its text color and make the field background transparent.

```css
.cardField {
  color: inherit;
  background-color: transparent;
}
```

### Clear a route’s own scenario on unmount

Call [`disposeAndClearOwned()`](https://github.com/onyxia-js/onyxia/blob/main/src/scenarios/README.md#release-a-routes-own-scenario) when a route unmounts to unregister its scenarios and stop any setup or session they own. If another route has activated a different definition with the same ID, its session keeps running.

```ts
import { useEffect } from 'react'
import { registerScenarios, type Scenario } from 'onyxia/scenarios'

export function useRouteScenario(scenario: Scenario) {
  useEffect(() => {
    const catalog = registerScenarios([scenario])
    return () => {
      void catalog.disposeAndClearOwned().catch(error => console.error(error))
    }
  }, [scenario])
}
```

### Customize motion replay buttons

Pass `renderReplay` to [EasingEditor and SpringEditor](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#easing-editor) to use your own button. DevTools uses a circular play button beside the motion controls.

```tsx
import { EasingEditor, SpringEditor } from 'onyxia/controls'

function renderReplay(label: string, replay: () => void) {
  return <button type="button" aria-label={label} onClick={replay}>Preview</button>
}

function MotionSettings() {
  return (
    <>
      <EasingEditor label="Fade" renderReplay={renderReplay} />
      <SpringEditor label="Bounce" renderReplay={renderReplay} />
    </>
  )
}
```

## 1.0.0-beta.10 (2026-12-29)

### Record longer takes directly to a file

Use [`createFileRecorder()`](https://github.com/onyxia-js/onyxia/blob/main/src/recorder/README.md#record-directly-to-a-file) to stream WAV audio to an app-private cache file without loading the whole recording into JavaScript.

**Compatibility change** — Add `limited` and `finalizing` to exhaustive recorder state checks. At the duration limit, capture stops in `limited`. Call `stop()` to finalize the file and await it before starting another take.

```ts
import { createFileRecorder } from 'onyxia/recorder'

async function recordTenMinutes() {
  const recorder = createFileRecorder()
  try {
    await recorder.start({ maxDurationSeconds: 600 })
    await new Promise<void>((resolve, reject) => {
      recorder.subscribe(({ state, error }) => {
        if (state === 'limited') resolve()
        if (state === 'error') reject(error)
      })
    })
    const take = await recorder.stop()
    return take.path
  } finally {
    recorder.dispose()
  }
}
```

Cancelling while microphone permission is pending now prevents capture from starting. A late result from an earlier take can no longer cancel the next one, and errors in subscribers no longer discard completed recordings.

#### Limitations

- On the web, file recording requires origin-private file storage and fails if pending writes exceed 4 MiB.
- Move or delete completed cache files when you’re done with them.

### Set smooth corners across Onyxia

Choose a curve once for rounded controls, Panda buttons and surfaces. Apps using ordinary corners can now import `Surface` without bundling Lisse.

**Compatibility change** — If you used `Surface smooth` or `surface.smoothing`, pass the result of `SmoothCorners.configure()` to the `corners` prop on `PolishProvider` to keep smoothing enabled.

```tsx
import { TextInput } from 'onyxia/controls'
import { createButton } from 'onyxia/pandacss'
import { PolishProvider, Surface } from 'onyxia/polish'
import { SmoothCorners } from 'onyxia/smooth-corners'

const Button = createButton('save-button')
const corners = SmoothCorners.configure({ smoothing: 0.6 })

function Profile() {
  return (
    <PolishProvider corners={corners}>
      <Surface radius={16} padding={12}>
        <TextInput label="Name" />
        <Button style={{ borderRadius: 6 }}>Save</Button>
      </Surface>
    </PolishProvider>
  )
}
```

See [corner defaults](https://github.com/onyxia-js/onyxia/blob/main/src/polish/README.md#set-corner-defaults) for nested overrides.

#### Limitations

- Circles, pills and app-rendered markup keep their existing shapes.
- Smooth clipping requires a measured size and can hide overflow.

### Reproduce app states with typed sample responses

Use [scenarios](https://github.com/onyxia-js/onyxia/blob/main/src/scenarios/README.md) to supply sample responses for async operations during a run. Register [DevTools commands](https://github.com/onyxia-js/onyxia/blob/main/src/scenarios/app-commands/README.md) and reference the same definition from a [Gallery recipe](https://github.com/onyxia-js/onyxia/blob/main/src/gallery/README.md#select-a-scenario-before-navigation).

```ts
import { boundary, defineScenario, registerScenarios } from 'onyxia/scenarios'
import { registerScenarioCommands } from 'onyxia/scenarios/app-commands'
import { gallery } from 'onyxia/gallery'

const feed = boundary('news', {
  async load() {
    return (await fetch('/api/headline')).text()
  },
})
const news = defineScenario({
  id: 'news',
  setup({ mock }) {
    mock(feed, { load: 'Morning news' })
  },
})
const catalog = registerScenarios([news])
const controls = registerScenarioCommands()
const entries = gallery('reader', {
  home: { title: 'News', kind: 'shot', open: '/', scenario: news },
})
```

#### Limitations

Overrides apply only to operations wrapped with `boundary()`. Each JavaScript realm can run one scenario at a time. The app must register the scenario so Gallery can activate it by ID.

### Define screenshot and video recipes alongside features

Define [Gallery recipes](https://github.com/onyxia-js/onyxia/blob/main/src/gallery/README.md) in a feature’s `*.gallery.ts` file and export them with `export default`. Use `within` to target a button or text inside a named region or dialog.

```ts
// src/home.gallery.ts
import { gallery } from 'onyxia/gallery'

export default gallery('home', {
  welcome: { kind: 'shot', title: 'Welcome', open: '/' },
  settings: {
    kind: 'video', title: 'Settings', open: '/',
    play: [
      { tap: { button: 'Settings', within: { region: 'Account' } } },
      { wait: { text: 'Appearance', within: { dialog: 'Settings' } } },
    ],
  },
})
```

Share a journey with tests. Pass a checkpoint ID to `runGallery()` to stop there, or omit it to replay the whole journey. The driver supplies the value for `explanation` from a fixture.

```ts
// src/member/appeal.gallery.ts
import { journey, runGallery, type GalleryDriver } from 'onyxia/gallery'

const shots = journey('member', { open: '/appeal' }, {
  form: { title: 'Appeal form' },
  draft: { play: [{ fill: { testId: 'appeal-explanation' }, input: 'explanation' }] },
})
export default shots

export function review(driver: GalleryDriver) {
  return runGallery(shots, driver, 'member.draft')
}
```

List the output paths for capture agents, then serve the saved media and open **Window → Gallery** in desktop DevTools.

```sh
onyxia-gallery list --json
onyxia-gallery serve
```

#### Limitations

Recipes describe the steps. Agents use platform capture tools to save PNGs and MP4s.

### Export documents on Android

[Files](https://github.com/onyxia-js/onyxia/blob/main/src/files/README.md) now opens the Android system document picker for exports. `saveAs()` reports success only after the destination stream closes.

```ts
import { saveAs } from 'onyxia/files'

const bytes = new TextEncoder().encode('Meeting notes')
const result = await saveAs('notes.txt', bytes, { mimeType: 'text/plain' })
```

#### Limitations

Export requires temporary space for the staged copy. Aborting while the picker is open takes effect when it returns.

### Share a grid with independently updating controls

Share one table between `DataGrid` and custom controls. A component that reads only `sorting` can skip re-rendering when the row selection changes.

**Breaking change** — Replace `useGridTable(options)` with `useDataGrid(options)`. Access the table through `grid.table` and replace `useGridTableState(table)` with `useSnapshot(grid.state$)`.

```tsx
import { DataGrid, useDataGrid, type GridController } from 'onyxia/data-grid'
import { useSnapshot } from 'onyxia/valtio'

type Person = { name: string }

function SortCount({ grid }: { grid: GridController<Person> }) {
  const { sorting } = useSnapshot(grid.state$)
  return <span>Sorted columns {sorting.length}</span>
}

function People({ data }: { data: Person[] }) {
  const grid = useDataGrid({ data, columns: [{ accessorKey: 'name' }] })
  return (
    <>
      <SortCount grid={grid} />
      <DataGrid grid={grid} label="People" selection />
    </>
  )
}
```

See the [grid controller guide](https://github.com/onyxia-js/onyxia/blob/main/src/data-grid/README.md#share-a-grid-with-custom-controls).

#### Limitations

- Subscriptions track top-level table state fields. Replace controlled arrays and objects when changing them.
- When passing a controller, set pagination and filter defaults in the hook.

### Preserve native rich-text edits

[Native rich text](https://github.com/onyxia-js/onyxia/blob/main/src/richtext/README.md) now respects the cursor position when the same character appears on both sides of a formatting change. Typing into an empty list or quote stays in the first block. A multiline paste sends one completed document to `onChange`. Link commands return `false` when the selection cannot accept a link.

```tsx
import { useRef } from 'react'
import { RichTextEditor, type RichTextEditorHandle } from 'onyxia/richtext'

function Note({ save }: { save: (html: string) => void }) {
  const editor = useRef<RichTextEditorHandle>(null)
  async function link() {
    if (await editor.current?.linkTo('https://example.org') === false) {
      console.log('Choose text that supports links.')
    }
  }
  return (
    <section>
      <RichTextEditor label="Note" ref={editor} onChange={save} />
      <button onClick={link}>Add link</button>
    </section>
  )
}
```

### Reopen a form draft without losing recent edits

Reopening a [form draft](https://github.com/onyxia-js/onyxia/blob/main/src/valtio/form/README.md#restore-selected-draft-fields) with the same storage object and key now waits for pending writes. Touching a field during restore preserves its saved value until you edit it or clear the draft. Expiry cleanup leaves newer saves intact. The decoder now receives `undefined` for explicitly cleared fields, including nested properties and array entries.

**Compatibility change** — `clear()` now rejects if removal fails. Await `clear()` after submission or `flush()` before leaving with unsaved edits. If either fails, keep the editor open so the user can retry.

```ts
import type { FormDraftPersistence } from 'onyxia/valtio/form'

async function leave(draft: FormDraftPersistence, submitted: boolean) {
  if (submitted) await draft.clear()
  else await draft.flush()
  draft.dispose()
}
```

### Theme plain HTML before adding classes

Opt into [the HTML reset](https://github.com/onyxia-js/onyxia/blob/main/src/reset/README.md) once at the app root for inherited typography, themed fields and buttons, and visible keyboard focus.

```ts
import 'onyxia/reset'
```

Panda apps can use the [same defaults with theme tokens](https://github.com/onyxia-js/onyxia/blob/main/src/pandacss/preset/README.md#theme-plain-html) in their config instead.

```ts
import { defineConfig } from '@pandacss/dev'
import { pandaPreset, pandaReset } from 'onyxia/pandacss/preset'

export default defineConfig({
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda', pandaPreset],
  globalCss: pandaReset,
})
```

### Keep received files if the connection fails after acknowledgement

[Iroh](https://github.com/onyxia-js/onyxia/blob/main/src/iroh/README.md) now treats a transfer as complete once the final acknowledgement stream closes. A later connection error no longer discards the attachment.

```ts
import { transferFile, type TransferConnection } from 'onyxia/iroh'

async function receive(connection: TransferConnection, secret: string) {
  return transferFile(connection, {
    side: 'host', secret, maxBytes: 1024,
    accept: (offer) => offer.name === 'notes.txt',
  })
}
```

### Discover commands that can run after navigation

DevTools and the command palette can offer an action before its screen mounts.

**Compatibility change** — `availability.ready` now means dispatch can start, even if the app needs to navigate first. Read `availability.route` only when `ready` is true. The route is present only when navigation is required.

```ts
import { listAppCommands } from 'onyxia/app-commands'

for (const { title, availability } of listAppCommands()) {
  if (availability.ready) {
    console.log(title, availability.route ? 'Navigate and run' : 'Run')
  } else {
    console.log(title, availability.reason)
  }
}
```

See the [app commands guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/README.md#check-whether-dispatch-can-start).

### Keep invalid dates visible and incomplete PINs out of form data

[Date and time fields](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) keep invalid text visible when focus leaves the field. Replacing a controlled date drops stale edits. Form data omits the previous valid value and any incomplete PIN, including prefilled codes. On the web, either error blocks submission. Reset restores uncontrolled dates, PINs and clearable text fields.

```tsx
import { DateInput, PinInput, TextInput } from 'onyxia/controls'

function Booking({ date }: { date: Date }) {
  return <form>
    <DateInput value={date} readOnly label="Arrival" name="arrival" required />
    <DateInput label="Departure" name="departure" />
    <TextInput label="Notes" clearable />
    <button type="reset">Reset</button>
    <PinInput defaultValue="1" label="Code" length={4} name="code" required />
    <button type="submit">Confirm</button>
  </form>
}
```

#### Limitations

Hosts without browser constraint validation need app-level submission checks.

### Keep Panda controls legible across themes

In dark mode, checkboxes and switches now use a contrasting foreground when checked. Color sliders show the full track, and the command palette recipe supplies a backdrop and panel even with `unstyled` enabled.

Rich text now has the same inset on web and native. On macOS, the editor no longer draws the text twice.

```tsx
import { CommandPalette } from 'onyxia/app-commands/palette'
import { RichTextEditor } from 'onyxia/richtext'
import { CheckboxInput, ColorPicker, ColorSlider, Switch } from 'onyxia/controls'
import {
  onyxiaCheckboxInput,
  onyxiaColorSlider,
  onyxiaCommandPalette,
  onyxiaSwitch,
  onyxiaRichTextEditor,
} from '../styled-system/recipes/index.mjs'

function Appearance({ reset }: { reset: () => void }) {
  return (
    <>
      <CheckboxInput label="Show labels" defaultChecked className={onyxiaCheckboxInput()} />
      <RichTextEditor label="Notes" className={onyxiaRichTextEditor()} defaultHTML="<p>Draft</p>" />
      <Switch label="Preview" defaultChecked className={onyxiaSwitch()} />
      <ColorPicker label="Accent" defaultValue="#397cc9">
        <ColorSlider channel="hue" className={onyxiaColorSlider()} />
      </ColorPicker>
      <CommandPalette
        unstyled
        classNames={onyxiaCommandPalette()}
        commands={[{ value: 'reset', label: 'Reset appearance', run: reset }]}
      />
    </>
  )
}
```

See the [Panda CSS guide](https://github.com/onyxia-js/onyxia/blob/main/src/pandacss/README.md) for setup.

### Stop camera startup when the session closes

Disposing a [camera session](https://github.com/onyxia-js/onyxia/blob/main/src/camera/README.md) from its first `starting` notification now rejects the start request before opening the camera. If the host has already received the start request, `dispose()` waits for recording to begin and then stops it.

```ts
import type { CameraSession } from 'onyxia/camera'

function watchStartup(session: CameraSession, isClosed: () => boolean) {
  return session.subscribe(({ state }) => {
    if (state === 'starting' && isClosed()) {
      session.dispose().catch(console.error)
    }
  })
}
```

A stop requested from a `stopping` listener now joins the original stop, including its result or failure.

```ts
import type { CameraSession } from 'onyxia/camera'

function observeStop(session: CameraSession) {
  return session.subscribe(({ state }) => {
    if (state === 'stopping') {
      void session.stopRecording().then(console.log, console.error)
    }
  })
}
```

### Bind static Panda classes directly

Pass a class string to `createButton` or `createControl` without wrapping it in a function. Recipes still infer typed variants.

```ts
import { TextInput } from 'onyxia/controls'
import { createButton, createControl } from 'onyxia/pandacss'
import { styles } from './sign-in.style'

export const Submit = createButton(styles.submit)
export const Field = createControl(TextInput, styles.field)
```

See the [Panda CSS guide](https://github.com/onyxia-js/onyxia/blob/main/src/pandacss/README.md#bind-static-classes-from-an-app-stylesheet) for the stylesheet and usage example.

### Refresh suggestions when accounts change

Pass `dataScope` to [Typeahead or Tokenizer](../src/controls/README.md) to discard pending results and rerun the current query when its dataset changes.

```tsx
import { Typeahead, type ControlOption } from 'onyxia/controls'

function People({ accountId, search }: {
  accountId: string
  search: (id: string, query: string, signal: AbortSignal) => Promise<ControlOption[]>
}) {
  return <Typeahead label="People" dataScope={accountId}
    loadOptions={(query, signal) => search(accountId, query, signal)} />
}
```

#### Limitations

Changing the scope preserves selections. Use a React key to reset uncontrolled selections too.

### Keep single-line inputs at their intended height

Single-line inputs and segmented date and time fields now use the configured control height even when the native editor would normally be taller. The Panda text input recipe applies height, padding and typography directly. The field gap now controls spacing around descriptions and errors without extra paragraph margins.

```tsx
import { DateInput, Field, TextInput } from 'onyxia/controls'
import { Input } from 'one/ui'
import { onyxiaDateInput, onyxiaTextInput } from '../styled-system/recipes/index.mjs'

function Project() {
  return (
    <>
      <Field label="Project" description="Visible to your team">
        <Input className={onyxiaTextInput()} />
      </Field>
      <TextInput label="Owner" className={onyxiaTextInput({ size: 'sm' })} />
      <DateInput label="Launch" className={onyxiaDateInput()} />
    </>
  )
}
```

See the [Panda CSS guide](https://github.com/onyxia-js/onyxia/blob/main/src/pandacss/README.md) for setup.

#### Limitations

The macOS editor adds a small internal text inset. On iOS the system `Input` can use its own font size.

### Resume chart scrubbing after a data refresh

[Charts](https://github.com/onyxia-js/onyxia/blob/main/src/charts/README.md) now end the current scrub when a refresh empties the plot. You can scrub again as soon as the data returns.

```tsx
import { Chart } from 'onyxia/charts'

function Sales({ data }: { data: { x: string; y: number }[] }) {
  return <Chart type="bar" data={data} width={300} height={200} onScrub={(hit) => console.log(hit)} />
}
```

### Faster updates for repeated inline icons

[Icon imports](https://github.com/onyxia-js/onyxia/blob/main/src/icons/README.md) now reuse static artwork across renders. Each SVG still accepts its own props, and icons with IDs keep their definitions scoped to each instance. Existing imports get the optimization automatically.

```tsx
import Check from 'icons:heroicons/check-solid'

export function Checklist({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map(item => (
        <li key={item}><Check aria-hidden /> {item}</li>
      ))}
    </ul>
  )
}
```

### Load blocking assets on React 18

[Asset boundaries](https://github.com/onyxia-js/onyxia/blob/main/src/suspense/README.md) can now suspend and retry on React 18 without importing React 19's `use` hook.

```tsx
import { Suspense } from 'react'
import { BlockingImage } from 'onyxia/suspense'

function Cover() {
  return (
    <Suspense fallback={<p>Loading cover…</p>}>
      <BlockingImage src="/cover.jpg" alt="Album cover" />
    </Suspense>
  )
}
```

### Let loading toasts expire after success

Changing the type of a [toast](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#show-toast-notifications) now applies the new type’s default duration and announcement priority. Explicit overrides still take precedence.

```ts
import { createToaster } from 'onyxia/controls'

const toaster = createToaster()
const id = toaster.loading('Saving')
toaster.update(id, { type: 'success', title: 'Saved' })
```

### Keep DevTools connected when inspection data is too large

The [DevTools bridge](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md) now skips optional inspection data that would exceed the relay’s message size limit. `encodeFrame()` checks the size in UTF-8 bytes, so a message can exceed the limit even when its character count looks safe.

```ts
import { encodeFrame } from '@onyxia-js/devtools/protocol'

const message = '例'.repeat(90_000)
try {
  encodeFrame('outcome', { requestId: 'demo', outcome: { ok: false, message } })
} catch {
  console.log('Shorten the message before sending it.')
}
```

### Detect the web host when checking global shortcuts

[Global shortcut](https://github.com/onyxia-js/onyxia/blob/main/src/global-shortcuts/README.md) checks in packaged web apps now report `platform: "web"` and `supported: false`.

```ts
import { getGlobalShortcutSupport } from 'onyxia/global-shortcuts'

const support = await getGlobalShortcutSupport()
console.log(support.platform, support.supported) // web, false
```

#### Limitations

Browsers cannot register OS-wide shortcuts.

### Catch asynchronous global shortcut failures

[Global shortcuts](../src/global-shortcuts/README.md) now send rejected handler promises to `onError` alongside synchronous errors.

```ts
import { createGlobalShortcuts } from 'onyxia/global-shortcuts'

async function bindSearch(openSearch: () => Promise<void>) {
  const shortcuts = createGlobalShortcuts({ onError: console.error })
  const result = await shortcuts.register({
    id: 'search', accelerator: 'Mod+Shift+Space', onPress: openSearch,
  })
  return { shortcuts, result }
}
```

### Avoid releasing a sound player twice during loading

Replacing a clip or disposing a [sound bank](https://github.com/onyxia-js/onyxia/blob/main/src/sounds/README.md) while a clip loads now releases the player exactly once.

```ts
import { createSoundBank } from 'onyxia/sounds'

const bank = createSoundBank()
const pending = bank.load('tap', '/tap.wav')
bank.dispose()
await pending.catch(() => {})
```

### Retry `release()` on macOS tray apps

Concurrent calls to `release()` on the same [tray residency hold](https://github.com/onyxia-js/onyxia/blob/main/src/tray/README.md) share one request. If it fails, call `release()` again to retry.

```ts
import { keepAppResident } from 'onyxia/tray'

const hold = await keepAppResident()
await hold.release().catch(() => hold.release())
```

## 1.0.0-beta.9 (2026-12-26)

### Link native modules from imports

Upgrade the One CLI and npm package together to a release with import-based native discovery. Remove manual Android module entries and rebuild. This app uses haptics and recording without linking Lottie.

```ts
import { playHaptic } from 'onyxia/pulsar'
import { createAudioRecorder } from 'onyxia/recorder'

export async function record() {
  const recorder = createAudioRecorder()
  await playHaptic('selection')
  await recorder.start()
  return recorder
}
```

See the [Pulsar](../src/pulsar/README.md), [recorder](../src/recorder/README.md), and [Lottie](../src/lottie/README.md) guides.

#### Limitations

Apps still need to declare microphone access for recording. Re-exporting a native module can also include it in the build.

### Clearer calendar and Select states

Calendar dates and month navigation use the control palette. Panda Select options keep their text readable in dark themes, distinguish disabled rows and highlight the option reached with the arrow keys.

```tsx
import { Calendar } from 'onyxia/controls'
import { createSelect } from 'onyxia/pandacss'
import { onyxiaCalendar, onyxiaSelect } from '../styled-system/recipes/index.mjs'

const Select = createSelect(onyxiaSelect)

export function Schedule() {
  return (
    <div className="dark" style={{ colorScheme: 'dark' }}>
      <Calendar className={onyxiaCalendar()} defaultValue="2026-05-18" />
      <Select
        label="Team"
        options={[
          { value: 'design', label: 'Design' },
          { value: 'research', label: 'Research' },
          { value: 'archive', label: 'Archive', disabled: true },
        ]}
      />
    </div>
  )
}
```

See the [Panda CSS guide](../src/pandacss/README.md).

### Precompiled ArkType validation

Onyxia builds validators such as `isFileError` ahead of time so the packaged checks run without compiling a schema at startup.

```ts
import { isFileError } from 'onyxia/files'

export function fileErrorCode(error: unknown) {
  return isFileError(error) ? error.code : undefined
}
```

See the [files guide](../src/files/README.md).

## 1.0.0-beta.8 (2026-12-19)

### Edit artwork and animations

Link width and height, adjust rotation, and export a gradient as CSS with the [artwork controls](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#edit-artwork-properties).

```tsx
import { AngleInput, GradientPicker, VectorInput, formatGradient } from 'onyxia/controls'

function Artwork() {
  return (
    <>
      <VectorInput label="Size" defaultValue={[120, 80]} min={0} linked unit="px" />
      <AngleInput label="Rotation" defaultValue={45} />
      <GradientPicker label="Fill" onValueChange={fill => console.log(formatGradient(fill))} />
    </>
  )
}
```

Drag both ends of a range together, loop playback, or edit an SVG path with the [animation controls](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#tune-animation-and-artwork).

```tsx
import { PathEditor, ProgressEditor, Slider } from 'onyxia/controls'

function AnimationTools() {
  return (
    <>
      <Slider label="Window" defaultValue={[20, 80]} min={0} max={100} dragRange />
      <ProgressEditor label="Travel" duration={2} loop onValueChange={console.log} />
      <PathEditor label="Trail" defaultValue="M 10 100 C 60 100 180 30 260 30" onValueChange={console.log} />
    </>
  )
}
```

#### Limitations

- Paths must start with one absolute move and contain only open cubic Bézier segments.
- Gradient stops must use hex, RGB, HSL, or `transparent` and appear in ascending order by offset.

### DevTools moves to its own package

**Breaking change.** Install `@onyxia-js/devtools` and replace the `onyxia/devtools` prefix in imports and plugin configuration. Keep existing suffixes such as `/bridge` and `/ui`. See the [DevTools guide](https://github.com/onyxia-js/devtools) for setup.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins: [devtoolsPlugin({ instrumentation: ['@onyxia-js/devtools/workspace'] })],
  },
}
```

### Expose app commands to AI models and render generated layouts

Expose selected commands as [AI SDK tools](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/ai-sdk/README.md). The SDK requests approval by default.

```ts
import { registerAppCommand } from 'onyxia/app-commands'
import { commandTool } from 'onyxia/app-commands/ai-sdk'

registerAppCommand({
  id: 'clock.read',
  title: 'Read UTC time',
  result: { fields: { now: { type: 'string' } } },
  run: () => ({ now: new Date().toISOString() }),
})
export const tools = { readClock: commandTool('clock.read') }
```

Validate generated layouts against the [catalog](https://github.com/onyxia-js/onyxia/blob/main/src/json-render/catalog/README.md) and apply your own CSS classes and variants through the [One registry](https://github.com/onyxia-js/onyxia/blob/main/src/json-render/README.md).

```tsx
import { JSONUIProvider, Renderer, type Spec } from '@json-render/react'
import { createOnyxiaRegistry } from 'onyxia/json-render'
import { createOnyxiaCatalog } from 'onyxia/json-render/catalog'

const variants = { Stack: { card: 'reportCard', inset: 'reportInset' } }
const onyxiaCatalog = createOnyxiaCatalog(variants)
const onyxiaRegistry = createOnyxiaRegistry({ classNames: { Stack: 'report' }, variants })

function Report({ spec }: { spec: Spec }) {
  if (!onyxiaCatalog.validate(spec).success) return null
  return (
    <JSONUIProvider registry={onyxiaRegistry}>
      <Renderer registry={onyxiaRegistry} spec={spec} />
    </JSONUIProvider>
  )
}
```

#### Limitations

Tools run in the process that registered the command. Recreate them when the registry changes. Each handler must still check authorization.

### Build custom controls with React hooks

**Behavior change.** `useTypeahead` now highlights the first enabled result automatically, matching `Typeahead`. Use the [search field bindings](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#build-a-custom-search-surface) to keep keyboard navigation in your own markup.

```tsx
import { useTypeahead } from 'onyxia/controls'

function Cities() {
  const field = useTypeahead({ options: [{ value: 'nyc', label: 'New York' }] })
  return (
    <div {...field.rootProps}>
      <label {...field.labelProps}>City</label>
      <input {...field.inputProps} />
      {field.open && (
        <div {...field.listProps}>
          {field.results.map(city => (
            <div key={city.value} {...field.getOptionProps(city)}>{city.label}</div>
          ))}
        </div>
      )}
    </div>
  )
}
```

The [color picker](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#build-custom-color-controls) now preserves exact RGB values when changing opacity or displaying a CSS color. Use `useColorPicker` to commit a change from your own button.

```tsx
import { useColorPicker } from 'onyxia/controls'

function Accent({ save }: { save: (value: string) => void }) {
  const color = useColorPicker({ defaultValue: '#0088cc', onValueCommit: save })
  return (
    <button type="button" onClick={() => color.setAlpha(0.5, true)}>
      Save {color.hex} at half opacity
    </button>
  )
}
```

Compose a [sortable list](https://github.com/onyxia-js/onyxia/blob/main/src/sortable-list/README.md#bind-a-custom-viewport-and-rows) from your own viewport and row components.

```tsx
import { useState } from 'react'
import { useSortableList, useSortableRow, type SortableListState } from 'onyxia/sortable-list'

function Queue() {
  const [items, setItems] = useState(['Apple', 'Pear', 'Plum'])
  const list = useSortableList({ items, getId: item => item, onReorder: setItems })
  return (
    <ol ref={list.viewportRef} style={{ height: 240, overflowY: 'auto' }}>
      {list.indices.map(index => <Row key={list.ids[index]} list={list} index={index} />)}
    </ol>
  )
}

function Row({ list, index }: { list: SortableListState<string>, index: number }) {
  const row = useSortableRow(list, index)
  return (
    <li ref={row.rowRef} style={{ position: 'relative', top: row.layoutOffset }}>
      <div motion={row.motion}>
        <button type="button" {...row.handleProps}>Move {list.items[index]}</button>
        <button type="button" {...row.moveUpProps}>Up</button>
        <button type="button" {...row.moveDownProps}>Down</button>
      </div>
    </li>
  )
}
```

### Subscribe to video state in each control

Playback progress can now update the seek bar without rerendering the play button or its parent. Onyxia now includes Valtio as a runtime dependency.

**Breaking change for [custom video controls](https://github.com/onyxia-js/onyxia/blob/main/src/video/README.md#subscribe-inside-each-control) and Lightbox video transports.** Direct reads no longer subscribe to updates. Call `useSnapshot(player.state$)` in each control, read `muted` from the snapshot instead of `player.muted`, and pass the snapshot to `player.getSeekProps(state)`.

```tsx
import { Slider } from 'onyxia/controls'
import { useSnapshot } from 'onyxia/valtio'
import { useVideo, type VideoController } from 'onyxia/video'

function Clip({ src }: { src: string }) {
  const player = useVideo({ src })
  return (
    <section>
      {player.surface}
      <Transport player={player} />
      <Seek player={player} />
    </section>
  )
}

function Seek({ player }: { player: VideoController }) {
  const state = useSnapshot(player.state$)
  return <Slider aria-label="Seek" {...player.getSeekProps(state)} />
}

function Transport({ player }: { player: VideoController }) {
  const { playing, muted } = useSnapshot(player.state$)
  return (
    <>
      <button type="button" onClick={playing ? player.pause : player.play}>
        {playing ? 'Pause' : 'Play'}
      </button>
      {player.capabilities.mute && (
        <button type="button" aria-pressed={muted} onClick={() => player.setMuted(!muted)}>
          Mute
        </button>
      )}
    </>
  )
}
```

### Play Pulsar haptics on press

Pass a Pulsar preset or custom pattern to [PressFeedback](https://github.com/onyxia-js/onyxia/blob/main/src/polish/README.md#choose-a-press-haptic) to play it on pointer down.

```tsx
import { PressFeedback } from 'onyxia/polish'

function Choices({ choose }: { choose: (id: string) => void }) {
  return (
    <>
      <PressFeedback haptic="selection">
        <button onClick={() => choose('a')}>A</button>
      </PressFeedback>
      <PressFeedback haptic={[{ at: 0, intensity: 0.8 }, { at: 60, intensity: 0 }]}>
        <button onClick={() => choose('b')}>B</button>
      </PressFeedback>
    </>
  )
}
```

#### Limitations

Unsupported effects are silent. Pulsar effects require a supported iOS or Android device and [platform setup](https://github.com/onyxia-js/onyxia/blob/main/src/pulsar/README.md).

### Let users edit command palette shortcuts

Set `palette: true` to include a registered command in `useAppCommandPalette()`. Pass a shortcut map and change handler to let users record, clear, or reset shortcuts.

```tsx
import { useState } from 'react'
import { registerAppCommand } from 'onyxia/app-commands'
import { CommandPalette, useAppCommandPalette } from 'onyxia/app-commands/palette'

registerAppCommand({
  id: 'clock.show',
  title: 'Log current time',
  palette: true,
  run() {
    console.log(new Date())
  },
})

export function AppPalette() {
  const commands = useAppCommandPalette()
  const [shortcuts, setShortcuts] = useState<Record<string, string | null>>({})
  return (
    <CommandPalette
      commands={commands}
      shortcuts={shortcuts}
      onShortcutsChange={setShortcuts}
    />
  )
}
```

**Breaking change for custom palettes.** Replace `CommandPaletteDialog` and `CommandPaletteSearch` with one `CommandPalette.Root`. Set the opening shortcut on the root and render one item per list callback.

```tsx
import { CommandPalette as Palette, type PaletteCommand } from 'onyxia/app-commands/palette'

function Commands({ commands }: { commands: PaletteCommand[] }) {
  return (
    <Palette.Root commands={commands} shortcut="mod+k">
      <Palette.Trigger>Commands</Palette.Trigger>
      <Palette.Content aria-label="Commands">
        <Palette.Input />
        <Palette.List aria-label="Commands">
          {({ command }) => <Palette.Item command={command}><Palette.Label /></Palette.Item>}
        </Palette.List>
        <Palette.Close>Close</Palette.Close>
      </Palette.Content>
    </Palette.Root>
  )
}
```

See the [command palette guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/palette/README.md).

#### Limitations

- The palette skips registered commands that require input without defaults.
- Recording requires a hardware keyboard and captures one Control or Command combination at a time.
- Save the shortcut map in app preferences to keep edits across launches.

### Use the default Lottie renderer in custom players

`useLottie` selects the same renderer as `Lottie`. Attach the player to a container and render its surface inside it on web, Android, iOS, and macOS.

```tsx
import { useLottie } from 'onyxia/lottie'

function Preview({ url }: { url: string }) {
  const player = useLottie({ source: { url }, autoPlay: false })
  return (
    <section>
      <div ref={player.attach} style={{ width: 200, height: 200 }}>{player.surface}</div>
      <button onClick={player.play}>Play</button>
    </section>
  )
}
```

See the [Lottie guide](https://github.com/onyxia-js/onyxia/blob/main/src/lottie/README.md).

#### Limitations

Rebuild the Android app to include the native renderer. Local symlink installs need the [sandbox’s Kotlin path configuration](../sandbox/one.config.ts). Linux and Windows require a custom renderer. The built-in web renderer disables expressions by default.

### One compatibility and camera interruptions

**Breaking change.** Update One to meet the [new peer requirement](package.json). Onyxia now relies on One's promise-based macOS save panel and camera recording handles.

A [camera session](src/camera/README.md#observe-a-recording-session) reports completion or failure even when the host ends a take before you press Stop.

```ts
import { createCameraSession, type CameraHandle } from 'onyxia/camera'

async function record(camera: CameraHandle) {
  const session = createCameraSession(camera)
  session.subscribe(({ recording, error }) => {
    if (recording) console.log(recording.uri)
    if (error) console.error(error)
  })
  await session.startRecording()
  return session
}
```

### Robot state machine modules removed

**Breaking change.** Onyxia no longer exports `onyxia/robot` or `onyxia/robot/react`. Replace any state machines and React hooks that depend on these modules before upgrading.

## 1.0.0-beta.7 (2026-12-15)

### Add interaction feedback to One controls

Set shared press and keyboard focus styles with the experimental [Polish primitives](../src/polish/README.md). The button keeps its usual click handler.

```tsx
import { FocusRing, PolishProvider, PressFeedback } from 'onyxia/polish'

function Save({ save }: { save: () => void }) {
  return (
    <PolishProvider
      press={{ scale: 0.98, haptic: 'light' }}
      focusRing={{ width: 3, offset: 2, color: '#4676ef' }}
    >
      <FocusRing>
        <PressFeedback>
          <button onClick={save}>Save</button>
        </PressFeedback>
      </FocusRing>
    </PolishProvider>
  )
}
```

Slide a confirmation into view and let One’s `Presence` keep it mounted until the exit finishes.

```tsx
import { Presence } from 'one/ui'
import { transitions } from 'onyxia/polish'

function Banner({ visible }: { visible: boolean }) {
  return (
    <Presence>
      {visible && (
        <aside key="saved" {...transitions.slide({ direction: 'up', distance: 6, enter: 160, exit: 100 })}>
          Saved to device
        </aside>
      )}
    </Presence>
  )
}
```

Let people drag a panel down or close it with a button. Both paths call the same app handler.

```tsx
import { DragDismiss } from 'onyxia/polish'

function Panel({ close }: { close: () => void }) {
  return <DragDismiss direction="down" threshold={0.6} snaps={[0.25]} onDismiss={close}>
    <button onClick={close}>Close panel</button>
  </DragDismiss>
}
```

#### Limitations

The app removes the panel after dismissal. Haptics depend on device support.

### Open full-screen image and video galleries

Open images and videos from thumbnails with the experimental `onyxia/lightbox` module. Swipe between items, pinch to zoom photos, and drag to dismiss. Pass the opening buttons to the viewer so it can animate back to the selected thumbnail.

```tsx
import { Lightbox, useLightbox, type LightboxMedia } from 'onyxia/lightbox'

const media: LightboxMedia[] = [
  { src: '/coast.jpg', alt: 'Coast', width: 1200, height: 800 },
  { type: 'video', src: '/tour.mp4', alt: 'Coastal tour', poster: '/tour.jpg' },
]

function CoastalTour() {
  const gallery = useLightbox({ media })
  return (
    <section>
      {media.map((item, index) => (
        <button key={item.src} {...gallery.getTriggerProps(index)}>
          <img src={item.type === 'video' ? item.poster : item.src} alt={item.alt} />
        </button>
      ))}
      <Lightbox media={media} open={gallery.isOpen} onOpenChange={gallery.setOpen}
        index={gallery.index} onIndexChange={gallery.goTo} getTrigger={gallery.getTrigger} />
    </section>
  )
}
```

For a custom layout, place the close button in a toolbar and the thumbnail strip below the viewport.

```tsx
import { Lightbox, type LightboxMedia } from 'onyxia/lightbox'

export function Gallery({ media }: { media: LightboxMedia[] }) {
  return (
    <Lightbox.Root media={media}>
      <Lightbox.Trigger index={0}>Open gallery</Lightbox.Trigger>
      <Lightbox.Backdrop />
      <Lightbox.Content>
        <Lightbox.Viewport>
          <Lightbox.Media />
        </Lightbox.Viewport>
        <Lightbox.Toolbar>
          <Lightbox.Close />
        </Lightbox.Toolbar>
        <Lightbox.Thumbnails />
      </Lightbox.Content>
    </Lightbox.Root>
  )
}
```

See the [lightbox usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/lightbox/README.md) for setup and customization.

#### Limitations

- Thumbnail transitions use one corner radius and may miss class-based crop or clipping on native hosts without computed styles.
- Video requires a One host with playback support. Clips without posters show a placeholder during swipes.
- On Android, short containers can clip video controls from the accessibility tree. On macOS, gallery images can be named in the accessibility tree without an image role.

### UnoCSS Attributify for One

Register the experimental UnoCSS plugin in `one.config.ts` to generate CSS at build time.

```ts
import { unoCSSPlugin } from 'onyxia/unocss'

export default {
  bun: {
    plugins: [unoCSSPlugin()],
  },
}
```

Import the generated stylesheet and use utility attributes on web and native.

```tsx
/** @jsxImportSource react */
import 'onyxia:uno.css'

export function Notice() {
  return <div p="x-4 y-2">Ready</div>
}
```

See the [UnoCSS guide](../src/unocss/README.md) for peer installation, the stylesheet import, and JSX setup.

#### Limitations

Bare utility props require the React JSX pragma in each file that uses them. Use explicit string values and CSS utilities supported by the target host.

### Play short sound effects

Create a bank of named sounds, overlap voices with per-play volume, and bound simultaneous playback. The bank stops and releases its players when disposed.

```ts
import { createSoundBank } from 'onyxia/sounds'

const sounds = createSoundBank({ maxVoices: 4 })
await sounds.load('tap', 'https://example.com/tap.wav')
function onTap() {
  void sounds.play('tap', { volume: 0.5 })
}
```

See the [sounds guide](https://github.com/onyxia-js/onyxia/blob/main/src/sounds/README.md) for lifetime management and platform behavior.

#### Limitations

Windows is unsupported. Browsers may require a user gesture. Supported formats, source URIs, and latency depend on the One host and its audio backend.

### Use Onyxia components without UI SDK

Controls, the command palette, lightbox, power search, and DevTools now use React and One directly. Dialogs, alerts, sheets, menus, popovers, and tooltips keep your app’s CSS across hosts. The `onyxia/ui-sdk` export and its `createParts` helper have been removed. Replace mapped parts with controls from `onyxia/controls` or compose One elements with React state. You can remove `@ui-sdk/core` and `@ui-sdk/react` if your app has no other uses for them.

This changes the experimental APIs that previously inherited SDK props. Check custom render callbacks, change details, and toast queues against the [controls guide](../src/controls/README.md) and [palette guide](../src/app-commands/palette/README.md).

Style a sheet with your app’s CSS and enable haptic feedback at snap points. Pull down to dismiss once the content has scrolled to the top.

```tsx
import { BottomSheet } from 'onyxia/controls'

function Details({ className }: { className: string }) {
  return (
    <BottomSheet trigger="Details" title="Photo details" className={className}
      snapPoints={[0.4, 0.8]} defaultSnapPoint={0.4} snapHaptics>
      <p>Image size: 640 × 400</p>
    </BottomSheet>
  )
}
```

[Animate the backdrop and surface](../src/controls/README.md#animate-surfaces-and-individual-parts) from the same progress value. Enable `animateSize` to smooth out height changes as options appear.

```tsx
import { Dialog } from 'onyxia/controls'
import { useState } from 'react'

function Options() {
  const [more, setMore] = useState(false)
  return (
    <Dialog trigger="Options" title="Options" animateSize
      motion={({ openProgress }) => ({
        backdrop: { opacity: openProgress },
        surface: { scale: openProgress },
      })}>
      <button onClick={() => setMore(!more)}>Toggle advanced options</button>
      {more && <input aria-label="Custom name" />}
    </Dialog>
  )
}
```

Slide notifications up and let people swipe right to dismiss them.

```tsx
import { createToaster, ToastViewport } from 'onyxia/controls'
import { useState } from 'react'

function SaveNotice() {
  const [toaster] = useState(() => createToaster())
  return (
    <>
      <button onClick={() => toaster.success('Saved')}>Show confirmation</button>
      <ToastViewport toaster={toaster} swipe="right" motion={{ preset: 'slideUp' }} />
    </>
  )
}
```

#### Limitations

On the web, a drag that begins before One finishes loading its gesture runtime can be missed. The close button remains available.

### Use vanilla stores with Valtio projections

Use `createProjection()` to read an existing vanilla store through Valtio snapshots and subscriptions. The source owns writes and publishes changes, and the projection updates nested proxies in place.

```ts
import {
  type ProjectionSource,
  createProjection,
  snapshot,
} from 'onyxia/valtio'

function readUpdatedCount(source: ProjectionSource<{ count: number }, number>) {
  const projection = createProjection(source)
  try {
    projection.write(1)
    return snapshot(projection.state$).count
  } finally {
    projection.dispose()
  }
}
```

Use stable IDs to keep watching the original first row when the source reorders the list. Call the returned function to stop watching.

```ts
import {
  type ProjectionSource,
  createProjection,
  subscribe,
} from 'onyxia/valtio'

type Row = { id: string; label: string }

function watchFirstRow(source: ProjectionSource<{ rows: Row[] }, Row[]>) {
  const projection = createProjection(source, {
    getArrayItemKey: (item) =>
      'id' in item && typeof item.id === 'string' ? item.id : undefined,
  })
  const firstRow$ = projection.state$.rows[0]
  const unsubscribe = firstRow$
    ? subscribe(firstRow$, () => console.log(firstRow$.label))
    : () => {}

  // The subscription follows the row's ID if the source moves it.
  return () => {
    unsubscribe()
    projection.dispose()
  }
}
```

[Valtio projection usage guide](../src/valtio/README.md#project-vanilla-state)

#### Limitations

The source must expose an acyclic state tree of plain objects, arrays, and primitives. Writes use the source’s explicit write interface. Synchronous Valtio subscribers can observe intermediate property changes.

### Manage editable Valtio forms

Validate a name before saving and disable the submit button while the request runs.

```tsx
import { createForm } from 'onyxia/valtio/form'
import { useState } from 'react'

function Profile({ save }: { save: (name: string) => Promise<void> }) {
  const [form] = useState(() => createForm({
    initialValues: { name: '' },
    validate: ({ name }) => ({ name: name.trim() ? null : { code: 'required' } }),
  }))
  const name = form.useField('name')
  const { isSubmitting } = form.useSnapshot()
  const submit = form.handleSubmit(({ name }) => save(name))
  return (
    <>
      <input aria-label="Name" value={name.value} onBlur={name.onBlur}
        onChange={(event) => name.setValue(event.currentTarget.value)} />
      {name.touched && name.error && <p>Enter a name.</p>}
      <button disabled={isSubmitting} onClick={() => void submit()}>Save</button>
    </>
  )
}
```

On the web, restore only the name from local storage. Clear the draft after a successful save and dispose the subscription when editing ends.

```ts
import { createForm, persistFormDraft } from 'onyxia/valtio/form'

const form = createForm({ initialValues: { name: '', password: '' } })
const draft = persistFormDraft(form, {
  key: 'profile-user-123',
  fields: ['name'],
  storage: localStorage,
  decode(value) {
    return value && typeof value === 'object' && 'name' in value &&
      typeof value.name === 'string' ? { name: value.name } : {}
  },
})
await draft.ready

async function finishEditing(saved: boolean) {
  try {
    if (saved) await draft.clear()
  } finally {
    draft.dispose()
  }
}
```

See the [form guide](../src/valtio/form/README.md) for field bindings and draft storage.

#### Limitations

Forms require Valtio and support plain values with dot-separated field paths. Draft persistence requires an application-provided storage adapter and decoder.

### Extract a video poster

Extract a bounded JPEG from a local video at a chosen time, and store its bytes wherever your app owns media files.

```ts
import { extractVideoFrame } from 'onyxia/video-frame'

declare const videoUri: string
const poster = await extractVideoFrame({
  source: { uri: videoUri },
  timeMs: 500,
  maxWidth: 640,
  maxHeight: 640,
})
```

See the [video frame guide](../src/video-frame/README.md) for storage and failure handling.

#### Limitations

Available on iOS, macOS and web; Android, Linux and Windows are unsupported. Browser inputs must be a Blob or live blob URL. The selected frame can be near the requested time. Pixel limits do not bound encoded byte size or peak decoder memory.

### Strip descriptive app command metadata from production bundles

Add the opt-in Bun plugin to drop static descriptions, effect disclosures, readiness notes, retry hints, and field help from production bundles. Command handlers, dispatch rules, and validation still run.

```ts
import { productionAppCommands } from 'onyxia/app-commands/bun'

export default { bun: { plugins: [productionAppCommands()] } }
```

**Breaking change:** Migrate `onyxia/commands` and `onyxia/commands/palette` imports to `onyxia/app-commands` and `onyxia/app-commands/palette`. Rename the action APIs and types to use `AppCommand`, for example `registerAction` becomes `registerAppCommand` and `runAction` becomes `runAppCommand`. Effect API names are unchanged.

See the [app commands usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/README.md) and [Bun plugin setup](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/bun/README.md).

### Style a command palette

Target individual parts with CSS classes. Here the search field gets the app’s `search` class.

```tsx
import { CommandPalette } from 'onyxia/app-commands/palette'

export function ProjectCommands() {
  return <CommandPalette classNames={{ input: 'search' }} commands={[{ value: 'refresh', label: 'Refresh', run: () => console.log('refresh') }]} />
}
```

**Panda migration:** The `onyxiaCommandPalette` recipe is now a slot recipe. Bind it with `createSlotControl` and use `unstyled` to let Panda supply the styles.

```tsx
import { CommandPalette, type PaletteCommand } from 'onyxia/app-commands/palette'
import { createSlotControl } from 'onyxia/pandacss'
import { onyxiaCommandPalette } from '../styled-system/recipes/index.mjs'

const ThemedPalette = createSlotControl(CommandPalette, onyxiaCommandPalette)

function ProjectPalette({ commands }: { commands: PaletteCommand[] }) {
  return <ThemedPalette unstyled commands={commands} />
}
```

See the [palette guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/palette/README.md) for custom dialog and search layouts.

#### Limitations

The plugin transforms direct calls with inline object declarations and static metadata. Code that relies on descriptive metadata at runtime should omit the plugin.

### Range slider types

Numeric range values now type-check for `Slider`, including uncontrolled defaults.

```tsx
import { Slider } from 'onyxia/controls'

function Budget() {
  return <Slider label="Budget" defaultValue={[20, 80]} />
}
```

See the [controls usage guide](../src/controls/README.md) for setup and more examples.

## 1.0.0-beta.6 (2026-12-11)

### Render controls with Onyxia-owned surfaces

Onyxia controls now render custom HTML and CSS across hosts while using shared UI SDK behavior. Menus, dialogs, sheets, date and time fields, and notifications do not rely on One's skin or platform UI. See the [controls guide](../src/controls/README.md) for setup and examples.

Compatibility: `CheckboxInput` now uses the native `onChange` event. `Dialog` accepts `dialog` or `sheet` presentation instead of One's adaptive presentation. `BottomSheet` no longer accepts One snap points, and `ToastViewport` now requires an Onyxia toaster from `createToaster`.

```tsx
import { CheckboxInput } from 'onyxia/controls'

export function UpdatePreference({
  checked,
  setChecked,
}: {
  checked: boolean
  setChecked: (checked: boolean) => void
}) {
  return (
    <CheckboxInput
      label="Product updates"
      checked={checked}
      onChange={(event) => setChecked(event.currentTarget.checked)}
    />
  )
}
```

#### Limitations

- Surfaces use Onyxia HTML and CSS instead of One's native platform menus, dialogs, and sheets.
- `ToastViewport` must be connected to a toaster created with `createToaster`.

### Tiptap-compatible rich-text editing on native One hosts

Use `onyxia/richtext` in a shared One route. Native editing uses Tiptap's built-in StarterKit schema and ProseMirror transactions and history, rendered with One HTML and native text input. It shares HTML, selection positions, built-in formatting, and undo behavior with web. Apps retain control of their toolbars and draft storage. Native paste is plain text; Tiptap input rules, paste rules, automatic link detection, and custom extension plugins are not run yet. The WebView-only `nativeCSS` and `onError` props are removed; style all hosts through `className` and app CSS.

Commands that previously returned a boolean now return a promise, including on the web. Await the result before checking whether an edit succeeded.

```tsx
import { useRef } from 'react'
import { RichTextEditor, type RichTextEditorHandle } from 'onyxia/richtext'

function DraftEditor({ saveDraft }: { saveDraft: (html: string) => void }) {
  const editor = useRef<RichTextEditorHandle>(null)

  return (
    <>
      <button type="button" onClick={async () => {
        if (await editor.current?.apply('bold')) {
          console.log('Bold applied')
        }
      }}>Bold</button>
      <RichTextEditor ref={editor} label="Draft" onChange={saveDraft} />
    </>
  )
}
```

See the [Rich text usage guide](../src/richtext/README.md) for native styling and supported editing behavior.

#### Limitations

- Native paste is plain text. Native editing does not run Tiptap input or paste rules, automatic link detection, or custom extension plugins.
- Native editing supports the built-in StarterKit schema; app-owned toolbars and draft storage remain the caller's responsibility.

### Stream Iroh transfers and scan invites on mobile

The One sandbox supports file transfers on native targets, with an in-app QR scanner on mobile. Recipients can approve an Iroh file transfer for immediate stream consumption. The One web sandbox demonstrates playback of a fragmented MP4 while it arrives.

```ts
import { transferFile, type FileOffer, type TransferConnection } from 'onyxia/iroh'

export function receiveStream(
  connection: TransferConnection,
  secret: string,
  approve: (offer: FileOffer) => Promise<boolean>,
  destination: WritableStream<Uint8Array>,
  signal: AbortSignal,
) {
  return transferFile(connection, {
    side: 'guest',
    secret,
    signal,
    maxBytes: 20 * 1024 * 1024,
    async accept(offer) {
      if (!(await approve(offer))) {
        return false
      }
      return { consume: (source) => source.pipeTo(destination, { signal }) }
    },
  })
}
```

See the [Iroh usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/iroh/README.md) for setup and receiver approval.

#### Limitations

- Each transfer uses a dedicated connection for one file, and both peers must use the same invite secret. Set `maxBytes` to bound accepted file size.
- Live video preview depends on browser or device codec support.

### Panda CSS recipes for Onyxia controls

The Panda preset defines Onyxia spacing, sizing, typography, radius, and light/dark semantic color tokens, plus recipes across the controls and styled widgets. Bind a single-root recipe with `createControl`, a named-part recipe with `createSlotControl`, or use the specialized Button and Select factories. Apps can replace theme tokens and recipe defaults, add variant axes, or define new variants. Editors, sliders, charts, crop editors, and video seek controls expose typed class hooks for instance styling. The built-in secondary and destructive Button variants now apply their colors directly. Select uses a custom sheet on small touch screens and an anchored popup elsewhere.

Compatibility: `onyxiaSlider` is now a slot recipe and must be bound with `createSlotControl` instead of `createControl`.

```tsx
import { TextInput } from 'onyxia/controls'
import {
  createControl,
  createSelect,
  createSlotControl,
} from 'onyxia/pandacss'
import {
  onyxiaSelect,
  onyxiaSlider,
  onyxiaTextInput,
} from '../styled-system/recipes/index.mjs'
import { Slider } from 'onyxia/controls'

const ProjectInput = createControl(TextInput, onyxiaTextInput)
const Select = createSelect(onyxiaSelect)
const VolumeSlider = createSlotControl(Slider, onyxiaSlider)

export function Preferences() {
  return (
    <>
      <ProjectInput label="Project" variants={{ size: 'lg' }} />
      <VolumeSlider
        label="Volume"
        defaultValue={50}
        variants={{ size: 'lg' }}
      />
      <Select
        label="Theme"
        presentation="auto"
        variants={{ variant: 'rounded' }}
        options={[{ value: 'system', label: 'System' }]}
      />
    </>
  )
}
```

See the [Panda CSS guide](../src/pandacss/README.md) for setup, token paths, recipe names, and part customization.

#### Limitations

- This API is experimental and requires Panda CSS 2 plus the `@ui-sdk/core` and `@ui-sdk/react` peer packages.
- Select uses Onyxia-rendered sheets or popovers rather than the operating system's picker or action sheet.

### Add native macOS system tray support

One macOS apps can create a native status item with app-owned menu actions, controlled checkboxes and radio groups, window visibility helpers, and a releasable residency hold. One's desktop config must set `lastWindowClosed: 'stay'` for the process to remain alive after its final window closes. Linux, Windows, web and mobile report tray support as unavailable. See the [tray usage guide](../src/tray/README.md).

```ts
import { createTray, getTrayAvailability } from 'onyxia/tray'
import { openWindow } from 'one/desktop'

const support = await getTrayAvailability()
if (support.available) {
  const tray = await createTray({
    id: 'workspace',
    icon: { type: 'named', name: 'tray.full' },
    onActivate: () => void openWindow('main'),
  })
  // Later, call await tray.destroy().
}
```

#### Limitations

- Tray support is macOS only and requires a One native app build with the Swift source-module bridge. Other targets report unavailable.
- Keeping the process alive after its last window closes requires `lastWindowClosed: 'stay'` and a residency handle. Native icon and menu rendering cannot be styled by the package.
- Hide-on-close needs caller code in `onCloseRequest`; One does not currently expose a package API to hide windows automatically on close.

### Render Lottie natively on Android

Android playback now uses Airbnb's native Lottie renderer instead of a WebView. Add the Lottie Android Gradle dependency to `one.config.ts` and build with One's Android source build.

```tsx
import { Lottie } from 'onyxia/lottie'

export function IntroAnimation({ url }: { url: string }) {
  return <Lottie source={{ url }} loop />
}
```

See the [Lottie usage guide](../src/lottie/README.md) for Android setup and playback details.

#### Limitations

- The default native renderer supports iOS, macOS, and Android; web uses SVG rendering. Linux and Windows need an app-supplied engine.
- Android requires One's Android source build and the Lottie Gradle dependency shown above.

### Record microphone audio as portable WAV

`onyxia/recorder` captures microphone audio as 16-bit PCM WAV on web, iOS, Android, and macOS. It reports permission, recording state, duration, meter level, interruptions, and capability limits through one headless API. See the [recorder guide](../src/recorder/README.md).

```ts
import { createAudioRecorder } from 'onyxia/recorder'

const recorder = createAudioRecorder()
await recorder.start()
const take = await recorder.stop()
await upload(take.bytes, { type: take.mimeType })
recorder.dispose()
```

#### Limitations

- Linux and Windows are unsupported. Browser capture requires a secure context and a user gesture.
- Recording pauses when the app or page backgrounds and needs an explicit resume. Native WAV files are stored in reclaimable app-cache storage; move them to permanent storage for long-term retention.
- The API does not promise background recording or compressed formats such as AAC.

### Tune springs with overshoot and settling readouts

Use `SpringEditor` to tune stiffness and damping with sliders or exact values. DevTools shows the response, measures peak overshoot and 2% settling time, and replays the motion. Resetting a spring tweak restores both values together.

```tsx
import { SpringEditor } from 'onyxia/controls'

export function SpringPreview() {
  return (
    <SpringEditor
      label="Card spring"
      defaultValue={{ stiffness: 170, damping: 18 }}
      onValueChange={(spring) => console.log(spring)}
    />
  )
}
```

See the [spring editor guide](src/controls/README.md#spring-editor) for custom controls and the [DevTools workspace guide](src/devtools/workspace/README.md) for live tweaks.

#### Limitations

- `SpringEditor` models unit mass, accepts stiffness from 1 to 1000 and damping from 0 to 100, and limits its plot and replay to eight seconds.

### Add scoped in-app shortcuts

`onyxia/shortcuts` provides headless combo and sequence matching, contextual scopes, recording, remapping, validation, and explain traces. One commands remain the place for ordinary app actions and menu shortcuts; advanced bindings can call One command actions. Native One apps forward focused element keyboard events to the runtime, while browser targets can attach listeners directly. OS-wide registration stays in `onyxia/global-shortcuts`.

```tsx
import { useCommandAction } from 'one'
import { useEffect } from 'react'
import type { ShortcutRuntime } from 'onyxia/shortcuts'

export function ProjectBindings({ shortcuts }: { shortcuts: ShortcutRuntime }) {
  const runCommand = useCommandAction()
  useEffect(() => {
    const binding = shortcuts.bind({ sequence: 'g p', handler: () => runCommand('projects.open') })
    return () => binding.dispose()
  }, [shortcuts, runCommand])
  return null
}
```

See the [shortcuts usage guide](../src/shortcuts/README.md) for event forwarding, lifecycle cleanup, and platform behavior.

#### Limitations

- Native apps must forward focused element keyboard events; One does not provide a shared app-level native key stream. iOS and Android delivery must be supplied by the app.
- This module does not register OS-wide shortcuts, and app code cannot intercept OS-reserved shortcuts.

### Add the Onyxia camera module

`onyxia/camera` exposes One's inline camera and permission APIs alongside an observable recording-session controller with elapsed-time updates. One remains responsible for capture behavior and media output. See the [camera usage guide](../src/camera/README.md).

```tsx
import { useRef, useState } from 'react'
import type { CameraHandle } from 'onyxia/camera'
import { Camera, createCameraSession } from 'onyxia/camera'

function CameraRecorder() {
  const ref = useRef<CameraHandle>(null)
  const [ready, setReady] = useState(false)
  const session = useRef<ReturnType<typeof createCameraSession> | null>(null)
  return <>
    <Camera ref={ref} style={{ flex: 1 }} codeTypes={[]}
      onStateChange={(state) => setReady(state === 'ready')} />
    <button type="button" disabled={!ready} onClick={() => {
      if (ref.current) {
        session.current ??= createCameraSession(ref.current)
        void session.current.startRecording()
      }
    }}>Record</button>
  </>
}
```

### Register OS-wide shortcuts on macOS

`onyxia/global-shortcuts` adds normalized accelerators, conflict and reserved-key errors, lifecycle cleanup, and typed availability. macOS uses Carbon; Linux, web, iOS, and Android explicitly report unsupported until One exposes the required host APIs.

```ts
import { createGlobalShortcuts } from 'onyxia/global-shortcuts'

function openQuickEntry() {
  console.log('Open quick entry')
}

const shortcuts = createGlobalShortcuts()
const result = await shortcuts.register({
  id: 'quick-entry',
  accelerator: 'Mod+Shift+Space',
  onPress: () => openQuickEntry(),
})
if (!result.ok) console.warn(result.error.message)
```

See the [global shortcuts guide](../src/global-shortcuts/README.md) for platform limits and cleanup.

#### Limitations

- OS-wide registration is currently supported on macOS desktop only; other targets report unsupported.
- Carbon does not display the optional shortcut description. The consuming app must include the package's Swift source in its native build.

## 1.0.0-beta.5 (2026-12-10)

### New themed controls

See the [controls usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md).

Search for a single choice as you type with `Typeahead`, using local options or a debounced remote loader. Use `Tokenizer` with the same search options to select multiple values and remove them individually.

```tsx
import { Typeahead } from 'onyxia/controls'

export function CityField() {
  return <Typeahead label="City" options={[{ value: 'nyc', label: 'New York' }]} />
}
```

Select a day or an inclusive date range with an inline `Calendar`.

```tsx
import { Calendar } from 'onyxia/controls'

export function BookingCalendar() {
  return <Calendar mode="range" label="Stay" onValueChange={(range) => console.log(range)} />
}
```

Open the calendar from a `DateRangeInput` field to choose, clear, or apply a preset range.

```tsx
import { DateRangeInput } from 'onyxia/controls'

export function StayField() {
  return (
    <DateRangeInput
      label="Stay"
      presets={[
        { label: 'Holiday weekend', value: { start: '2026-12-24', end: '2026-12-27' } },
      ]}
    />
  )
}
```

Enter or paste a fixed-length verification code with `PinInput`.

```tsx
import { PinInput } from 'onyxia/controls'

export function CodeField({ verify }: { verify: (code: string) => void }) {
  return <PinInput label="Code" length={4} onComplete={verify} />
}
```

Collect whole or fractional ratings with `InputRating`.

```tsx
import { InputRating } from 'onyxia/controls'

export function ExperienceRating() {
  return <InputRating label="Experience" step={0.5} onValueChange={(score) => console.log(score)} />
}
```

Edit CSS colors with a `ColorPicker`, including a color area, channel sliders, and named presets.

```tsx
import { ColorPicker } from 'onyxia/controls'

export function BrandColor() {
  return <ColorPicker label="Brand color" defaultValue="#0088cc" showAlpha />
}
```

Show a link preview on hover or keyboard focus with `HoverCard`.

```tsx
import { HoverCard } from 'onyxia/controls'

export function AdaLink() {
  return <HoverCard href="/people/ada" content="Verification workflow maintainer">Ada</HoverCard>
}
```

Display a bounded measurement such as used storage with a circular `Meter`.

```tsx
import { Meter } from 'onyxia/controls'

export function StorageMeter({ used }: { used: number }) {
  return <Meter label="Storage used" value={used} max={10} showValue />
}
```

Use `CheckboxInput` for a labeled checkbox row with supporting text and mixed state. Use `CheckboxList` to group related choices and `RadioList` to pick one value.

```tsx
import { CheckboxInput } from 'onyxia/controls'

export function UpdatePreference() {
  return <CheckboxInput label="Product updates" description="Get an email when a new version ships." />
}
```

Use `Field` to theme the label, help text, and validation feedback of One form controls.

```tsx
import { Field } from 'onyxia/controls'
import { Input } from 'one/ui'

export function DisplayName() {
  return <Field label="Display name" name="displayName"><Input /></Field>
}
```

Show or hide a section with a themed `Collapsible` trigger or group related sections with `Accordion`.

```tsx
import { Collapsible } from 'onyxia/controls'

export function DeliveryDetails() {
  return <Collapsible trigger="Delivery details"><p>We send updates on Fridays.</p></Collapsible>
}
```

Host an app-owned picker in an anchored `ComplexSelector` field.

```tsx
import { ComplexSelector } from 'onyxia/controls'

export function ShippingSpeed() {
  return (
    <ComplexSelector label="Shipping speed" defaultValue="Standard" renderValue={(value) => value}>
      {({ select }) => <button type="button" onClick={() => void select('Express')}>Choose express</button>}
    </ComplexSelector>
  )
}
```

### Build structured search filters

Use `PowerSearch` to compose, edit, and remove field/operator filters while your app owns the query and results.

```tsx
import { PowerSearch, type PowerSearchFilter } from 'onyxia/power-search'

export function IssueFilters({
  filters,
  onChange,
}: {
  filters: readonly PowerSearchFilter[]
  onChange: (filters: readonly PowerSearchFilter[]) => void
}) {
  return (
    <PowerSearch
      config={{
        fields: [{
          key: 'title',
          label: 'Title',
          operators: [{ key: 'contains', label: 'contains', kind: 'text' }],
        }],
      }}
      filters={filters}
      onChange={onChange}
    />
  )
}
```

See the [power search usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/power-search/README.md).

### Run commands from a searchable palette

Open a searchable dialog from a button or keyboard shortcut, and run app actions without leaving the current screen.

The module has moved to `onyxia/commands` and the palette to `onyxia/commands/palette`. Update imports from `onyxia/actions` and `onyxia/actions/palette`. Existing function names such as `registerAction` and `runAction` still apply.

```tsx
import { CommandPalette } from 'onyxia/commands/palette'

export function ProjectCommands({ openSettings }: { openSettings: () => void }) {
  return (
    <CommandPalette
      shortcut="mod+k"
      commands={[{ value: 'settings', label: 'Open settings', run: openSettings }]}
    />
  )
}
```

See the [command palette usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/commands/palette/README.md).

### Coreframe DevTools extensions move to Coreframe v4

The Coreframe Dev tab moved to [Coreframe v4](https://github.com/coreframe-js/coreframe/blob/v4/node/dev/README.md). Remove `onyxia/devtools/coreframe` and `onyxia/devtools/queries` from your DevTools module list and remove any imports from those subpaths or `onyxia/devtools/queries/drizzle`.

### Send an attachment to a nearby device

The experimental `onyxia/iroh` adapter streams one file over an Iroh connection after the recipient approves it. The One web sandbox shows how to display a one-time QR invite on desktop and transfer a file in either direction.

```ts
import { transferFile, type TransferConnection } from 'onyxia/iroh'
import type { Attachment } from 'onyxia/files'

export function send(connection: TransferConnection, attachment: Attachment, secret: string) {
  return transferFile(connection, { side: 'host', attachment, secret, maxBytes: 20 * 1024 * 1024 })
}
```

See the [Iroh usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/iroh/README.md) for setup and receiver approval.

### Pick and inspect web elements in DevTools

Open **Styles → Pick element** in DevTools and click an element in the connected browser. The inspector shows editable **Tweaks**, read-only **Props**, then computed **Styles** and matching Panda CSS calls.

```ts
import { connectDevtoolsBridge, type DevtoolsBridgeOptions } from 'onyxia/devtools/bridge'
import { createWebDevtoolsInspector } from 'onyxia/devtools/bridge/web'

export function attachWebDevtools(options: DevtoolsBridgeOptions) {
  return connectDevtoolsBridge({ ...options, inspector: createWebDevtoolsInspector() })
}
```

In both the inspector and the session-wide **Tweaks** tab, use a slider or type an exact value for bounded numbers. Hex colors open a color picker with opacity, and booleans use a switch.

See the [web inspector guide](src/devtools/bridge/web/README.md) to register props and tweaks.

### DevTools tabs move to a left rail

Switch panels directly from the icon rail in the macOS app and web preview. Focus a tab to see its label and use Up or Down to move between panels. Panel state stays available when you switch back.

Custom tab contributions must now provide an `icon`. Use a built-in Tabler icon name, as shown below, or a custom React icon component. If you passed `visibleCount` to `WorkspaceTabs`, remove it. The rail scrolls when the window runs out of room.

```tsx
import type { DevtoolsTab } from 'onyxia/devtools/ui'

export const devtoolsTabs: readonly DevtoolsTab[] = [
  {
    id: 'connection',
    label: 'Connection',
    icon: 'sessions',
    Panel: ({ mode }) => <p>Connection mode: {mode}</p>,
  },
]
```

See the [DevTools UI guide](../src/devtools/ui/README.md) for setup and a custom icon example.

### Tune easing curves in your app and DevTools

Drag the cubic Bézier handles, choose a CSS preset, or enter exact values. Replay the motion before applying the timing function. DevTools treats the curve as a single tweak and resets all four coordinates together.

```tsx
import { formatCubicBezier } from 'onyxia/controls'
import { useTweak } from 'onyxia/tweaks'

export function Fade({ opacity }: { opacity: number }) {
  const curve = useTweak([0.25, 0.1, 0.25, 1], { name: 'Fade easing' })

  return (
    <p style={{
      opacity,
      transitionProperty: 'opacity',
      transitionDuration: '350ms',
      transitionTimingFunction: formatCubicBezier(curve),
    }}>
      Preview
    </p>
  )
}
```

See the [easing editor guide](src/controls/README.md#easing-editor) for standalone controls and custom rendering.

### Tune two coordinates with an XY pad

Use `XYPad` in your app to edit offsets and positions by dragging, using the arrow keys, or entering exact values. Register an XY tweak to use the pad in DevTools and reset both coordinates together.

```tsx
import { useTweak } from 'onyxia/tweaks'

export function OffsetLabel() {
  const axis = { min: -24, max: 24, step: 1 }
  const { x, y } = useTweak({ x: 0, y: 0 }, {
    name: 'Label offset',
    input: { type: 'xy', xAxis: axis, yAxis: axis },
  })

  return <span style={{ position: 'relative', left: x, top: y }}>Label</span>
}
```

See the [XY pad guide](src/controls/README.md#xy-pad) for the standalone control and custom rendering.

### Shape-following borders and shadows for SmoothCorners

Draw inside, centered, and outside strokes that follow the same smooth curve as the clipped content when it resizes. Use solid colors or gradients, choose solid, dashed, or dotted strokes, and layer inset or drop shadows.

```tsx
import { SmoothCorners } from 'onyxia/smooth-corners'

function SelectedCard() {
  return (
    <SmoothCorners
      corners={{ radius: 24 }}
      borders={{ outer: { width: 2, color: '#4f46e5' } }}
      shadows={{ outer: { color: '#334155', offsetY: 4, blur: 6, opacity: 0.2 } }}
      frameStyle={{ margin: 12 }}
      style={{ padding: 16 }}
    >
      Selected
    </SmoothCorners>
  )
}
```

See the [SmoothCorners usage guide](../src/smooth-corners/README.md) for configuring effects and styling their frame.

## 1.0.0-beta.4 (2026-12-09)

### Virtualized data grid

A customizable grid for large local and server-backed datasets, with row and column virtualization, pagination and incremental loading, and expandable trees.

- Find records with search, typed filters, facets, and multi-column sorting.
- Navigate by keyboard, select rows or ranges across pages, run row and bulk actions, and edit cells inline.
- Pin and reorder rows, customize column layouts, and restore saved views.
- Copy cell values or export displayed, selected, or filtered records to CSV.

```tsx
import { DataGrid } from "onyxia/data-grid";

export function PeopleGrid() {
  return (
    <DataGrid
      label="People"
      height={320}
      search
      selection
      options={{
        data: [{ id: "ada", name: "Ada" }],
        columns: [{ accessorKey: "name", header: "Name" }],
        getRowId: (person) => person.id,
      }}
    />
  );
}
```

See the [data-grid usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/data-grid/README.md).

### Experimental charts

Render responsive bar, line, area, scatter, pie, and donut charts. Group or stack series, customize axes and legends, and let users explore data with tooltips, crosshairs, selection, and an accessible data disclosure.

```tsx
import { Chart } from "onyxia/charts";

export function RevenueChart() {
  return (
    <Chart
      type="bar"
      accessibilityLabel="Monthly revenue"
      data={[{ x: "Jan", y: 12 }]}
      width={280}
      height={180}
      onPress={({ y }) => console.log(y)}
    />
  );
}
```

See the [charts usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/charts/README.md).

### Headless rich-text editing on web

Edit and save HTML in React and One web apps. Build a custom toolbar using formatting commands and selection state.

```tsx
import { RichTextEditor } from "onyxia/richtext";

export function ArticleEditor({ saveDraft }: { saveDraft: (html: string) => void }) {
  return (
    <RichTextEditor
      label="Article body"
      defaultHTML="<p>Start here</p>"
      onChange={saveDraft}
    />
  );
}
```

See the [richtext usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/richtext/README.md).

### Theme controls across One targets

Use experimental controls with styled defaults and shared CSS theme tokens. Customize their appearance while retaining native text editing.

```tsx
import { Switch, TextInput } from "onyxia/controls";

export function Preferences() {
  return (
    <section>
      <Switch label="Send reminders" defaultChecked />
      <TextInput label="Display name" placeholder="Ada" className="displayName" />
    </section>
  );
}
```

See the [controls usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md).

### Vertical sortable list preview

Reorder lists by dragging, using the keyboard, or pressing move buttons. Customize rows and drag handles, constrain allowed moves, and integrate with One VirtualList to render rows on demand.

```tsx
import { useState } from "react";
import { SortableList } from "onyxia/sortable-list";

export function TaskList() {
  const [tasks, setTasks] = useState([
    { id: "draft", name: "Draft" },
    { id: "review", name: "Review" },
  ]);

  return (
    <SortableList
      items={tasks}
      getId={(task) => task.id}
      onReorder={setTasks}
      renderViewport={(ref, rows) => (
        <div ref={ref} style={{ height: 240, overflowY: "auto" }}>
          {rows}
        </div>
      )}
      renderItem={(task, _index, { rowRef, motion, handleProps }) => (
        <div ref={rowRef}>
          <div motion={motion}>
            <button {...handleProps} type="button" aria-label={`Drag ${task.name}`}>
              Drag
            </button>
            {task.name}
          </div>
        </div>
      )}
    />
  );
}
```

See the [sortable-list usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/sortable-list/README.md).

### Embedded video for One apps

Play inline video with posters, seeking, and customizable or headless playback controls. Playback state and lifecycle events support custom overlays and recovery from media errors. The module supports web, iOS, macOS, and Android.

```tsx
import { Video } from "onyxia/video";

export function LessonVideo() {
  return <Video src="/lesson.mp4" poster="/lesson.jpg" />;
}
```

See the [video usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/video/README.md).

### Coreframe Dev and database Queries tabs

Check Coreframe's managed development status or run a read-only database query probe from a connected app. Use the [Coreframe Dev](src/devtools/coreframe/README.md) and [Queries](src/devtools/queries/README.md) guides to register the actions in your app. The Queries module includes a [server-side Drizzle adapter](src/devtools/queries/drizzle/README.md).

```ts
import { devtoolsPlugin } from 'onyxia/devtools'

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        modules: ['onyxia/devtools/coreframe', 'onyxia/devtools/queries'],
      }),
    ],
  },
}
```

### Select an image crop

Build an image crop selector with freeform or aspect-locked resizing, pointer and keyboard controls, and coordinates in original-image pixels. Use the default selector or build a custom interface with the headless hook.

```tsx
import { useState } from "react";
import { ImageCrop, createCenteredCrop, type Crop } from "onyxia/image-crop";

export function AvatarCrop() {
  const [crop, setCrop] = useState<Crop>(() =>
    createCenteredCrop({ width: 640, height: 480 }, { aspect: 1 }),
  );

  return (
    <ImageCrop
      src="/photo.jpg"
      alt="Photo to crop"
      width={320}
      height={240}
      imageWidth={640}
      imageHeight={480}
      crop={crop}
      onChange={setCrop}
      aspect={1}
      onComplete={(selection) => console.log(selection)}
    />
  );
}
```

See the [image-crop usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/image-crop/README.md).

### Configure DevTools tabs from modules

Choose which tabs appear in the DevTools app with one Bun plugin. On macOS, switch between connected apps in Sessions and stream their console output in Logs by opting in with `connectDevtoolsBridge({ ...options, captureConsole: true })`. The in-app bridge stays at `onyxia/devtools/bridge`. In Logs, press **⌘A** then **⌘C** to copy all visible records. Double-click a search result to see it in the full log history. If you embedded the sample workspace using the old default export from `onyxia/devtools`, import `DevtoolsPreview` from `onyxia/devtools/ui`.

```ts
import { devtoolsPlugin } from 'onyxia/devtools'

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        modules: ['onyxia/devtools/workspace', 'onyxia/devtools/styles'],
      }),
    ],
  },
}
```

[DevTools setup and contribution guide](https://github.com/onyxia-js/onyxia/blob/main/src/devtools/README.md)

### Pick, store, and save file attachments

Accept attachments through file pickers, drag and drop, browser paste, or native integrations. Read bounded byte ranges, stream contents, and keep app-private copies that can be reopened later. Save files to user-chosen destinations on supported hosts or hand them to the browser download manager. File operations support cancellation and size limits.

```ts
import { pick, readBytes, release } from "onyxia/files";

async function attachPdf(signal: AbortSignal) {
  const result = await pick({ type: "application/pdf" });
  if (result.status !== "picked") return;

  try {
    return await readBytes(result.attachments[0], {
      maxBytes: 5 * 1024 * 1024,
      signal,
    });
  } finally {
    await Promise.all(result.attachments.map(release));
  }
}
```

See the [files usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/files/README.md).

### Pulsar haptics on iOS and Android

Use Software Mansion Pulsar in One apps for system presets, custom haptic envelopes, and realtime feedback. Android requires a One Android source build and uses One’s system haptics for presets.

```ts
import { playHaptic } from 'onyxia/pulsar'

export const confirmSelection = () => playHaptic('success')
```

See the [Pulsar usage guide](src/pulsar/README.md) for setup and device support.

### Import individual icons in One apps

Bundle individual icons from installed Iconify collections or your own SVGs. Missing icons produce build errors that identify the import.

```ts
import { iconsPlugin } from "onyxia/icons";

export default {
  bun: { plugins: [iconsPlugin({ localDir: "assets/icons" })] },
};
```

See the [icons usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/icons/README.md).

### Play Lottie animations

Play Lottie JSON compositions with controls for progress, speed, and looping. Playback uses native Lottie on iOS and macOS and SVG on web and Android.

```tsx
import { Lottie } from "onyxia/lottie";

export function IntroAnimation() {
  return <Lottie source={{ url: "/intro.json" }} speed={1.5} loop />;
}
```

See the [lottie usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/lottie/README.md).

### Inspect Panda CSS in DevTools

Inspect the source location, authored styles, and generated class string for Panda CSS calls from the connected DevTools Styles tab.

Configure Styles through `devtoolsPlugin` in One or Bun. The standalone `devtoolsStylesPlugin` export and its custom CSS import option have been removed. Import Panda’s `css` from `styled-system/css` (relative and scoped paths work).

```ts
import { devtoolsPlugin } from "onyxia/devtools";

export default {
  bun: {
    plugins: process.env.NODE_ENV === "development" ? [devtoolsPlugin({ modules: ["onyxia/devtools/styles"] })] : [],
  },
};
```

See the [devtools/styles usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/devtools/styles/README.md).

### Require Onestack One 3.2

Onyxia now requires `one@^3.2.0`.

### Ship tweak defaults automatically with the DevTools workspace

Configure the [DevTools workspace](../src/devtools/workspace/README.md) in your app's build. Production builds use the defaults supplied to `useTweak` without running React hooks or registering live controls. Development builds keep live edits.

Apps without DevTools can import and register [`productionTweaks()` from `onyxia/tweaks/bun`](../src/tweaks/bun/README.md).

```ts
import { devtoolsPlugin } from 'onyxia/devtools'

export default {
  bun: {
    plugins: [devtoolsPlugin({ modules: ['onyxia/devtools/workspace'] })],
  },
}
```

### Compose class names with `cx`

Use `cx` to combine CSS Module classes and conditional classes into a string for `className`.

```tsx
import { cx } from 'onyxia/cx'
import styles from './SaveButton.module.css'

function SaveButton({ pending }: { pending: boolean }) {
  return (
    <button className={cx(styles.button, pending && styles.pending)} disabled={pending}>
      Save
    </button>
  )
}
```

See the [class names usage guide](../src/cx/README.md).

## 1.0.0-beta.3 (2026-12-09)

### Reveal images, video posters, and runtime fonts together

Use `<BlockingImages sources={[before, after]}>` to load both images in
parallel and reveal a comparison together. `BlockingBackgroundImage` gates
a decorative background, `BlockingVideoPoster` gates a web player on its
poster, and `BlockingFonts` waits for runtime fonts.

Use `preloadImage(src)` or `preloadFonts(fonts)` to start loading ahead of a
reveal. Call `resetImageError(src)` or `resetFontErrors(fonts)` before resetting
an Error Boundary to retry a failed load. In the browser, image gates wait for
decoding.

## 1.0.0-beta.2 (2026-12-09)

### DevTools uses Octane’s panel layout

The sample preview and live macOS app share Octane’s compact project bar, tab strip, light and dark palette, and action rows. Live actions with arguments open in a dedicated form, and live tweaks are grouped and searchable.

### Launch the sandbox as a native app

Use `bun run devtools:sandbox --target ios-simulator` to launch the sandbox on the configured iPhone simulator. On a host with One's Android build support, use `bun run devtools:sandbox --target android` to build and install the native app on a USB-connected Android device.

### Pin a DevTools window above other windows

Pass `onKeepOnTopChange` to the DevTools preview to show a Keep on Top button. For example, a One desktop app can use `<Devtools onKeepOnTopChange={(pinned) => setLevel(pinned ? "floating" : "normal")} />` with `setLevel` from `useWindow()`.

### Run actions and edit tweaks from macOS DevTools

Run `bun run devtools:sandbox` to open a paired browser session. The macOS DevTools window shows the running app's actions and mounted tweaks. Apps can opt in to the same connection with `connectDevtoolsBridge({ endpoint, grant, label, tweaks, openSocket })` from `onyxia/devtools/bridge`.

### See each module’s API maturity at a glance

Module guides now display a status banner, such as Preview for `onyxia/robot`, so you can see what to expect before adopting an API.

## 1.0.0-beta.1 (2026-12-09)

### Use actions and effects throughout your app

Define and invoke named operations with `defineAction` and `runAction` from `onyxia/actions`. Use `defineEffect` to declare a broadcast and `useEffectHandler` to subscribe for a component’s lifetime.

### Use Onyxia modules in a One app

Import the modules you use from their individual `onyxia/<module>` subpaths.

- Render a DevTools panel with `onyxia/devtools` and expose live-editable values with `onyxia/tweaks`.
- Give cards and panels smooth corners on web and native with `onyxia/smooth-corners`.
- Reveal an image and its surrounding content together at a client-side Suspense boundary with `BlockingImage` from `onyxia/suspense`.
- Define and run finite state machines with `onyxia/robot` and connect them to React with `onyxia/robot/react`.
- Compose state containers and subscribe to the fields a React component reads with `onyxia/valtio`.

### Render Vercel UI SDK primitives in One

Use `createParts` from `onyxia/ui-sdk` to turn a UI SDK primitive's slots into One elements that share state.

```tsx
import { toggle } from '@ui-sdk/core/toggle'
import { createParts } from 'onyxia/ui-sdk'

const { Root: MuteButton } = createParts(toggle, { root: "button" });

function MuteButtonExample() {
  return <MuteButton aria-label="Mute audio" />
}
```
