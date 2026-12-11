# Changelog

## 1.0.0-beta.7 (2026-12-11)

### UnoCSS Attributify for One

Register the experimental `onyxia/unocss` Bun plugin and import its stylesheet to use utility attributes like `p="x-4 y-2"` on web and native. The plugin generates CSS from your app sources during the build.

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

### Use vanilla stores with Valtio projections

Use `createProjection()` to read an existing vanilla store through Valtio snapshots and subscriptions. The source owns writes and publishes changes, and the projection updates nested proxies in place. Provide item keys to keep subscriptions attached to the same rows across reorders.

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

[Valtio projection usage guide](../src/valtio/README.md#project-vanilla-state)

#### Limitations

The source must expose an acyclic state tree of plain objects, arrays, and primitives. Writes use the source’s explicit write interface. Synchronous Valtio subscribers can observe intermediate property changes.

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
