---

name: onyxia-js
description: Choose and use Onyxia modules in a One app. Use this guide when adding cross-platform UI, coordinating app state and workflows, or building local development controls with Onyxia.
---

# Onyxia field guide

Onyxia is an optional toolkit for [One](https://onestack.dev/) apps. Start with the feature you need as you would with `import { SmoothCorners } from "onyxia/smooth-corners"`. One still provides the app runtime, routing, standard controls, and device APIs such as `One.Clipboard.setString(text)`.

## Install and choose a module

From an Onestack One app that meets the [One peer requirement](../../package.json), run `bun add onyxia@beta` until Onyxia v1 is stable. Import each module by its own subpath. Onyxia has no root import.

For One apps with the experimental Octane tarball, use `bunx onyxia-octane init` in a fresh project. Import `octane` from `@onyxia-js/octane/renderer` in One config and routing helpers from `@onyxia-js/octane/router`. The [native starter](https://github.com/onyxia-js/one-octane/blob/main/octane/README.md#start-a-one-app) supports basic containers, text, buttons, navigation, Switch, TextInput and TextArea. Use `onValueChange` for native editing. Use `ScrollView` and `ScrollRow` from `@onyxia-js/octane/interaction` for short vertical lists and `Draggable` for a horizontal drag that returns to center. Keep other controls in web-specific routes.

For experimental Octane web apps, the [local package build](https://github.com/onyxia-js/one-octane/blob/main/.agents/octane.md) mirrors every public path. Replace the `onyxia/` prefix with `@onyxia-js/octane/`, as in `import { TextInput } from '@onyxia-js/octane/controls'`. Keep nested suffixes such as `files/react` and `valtio/form`. Check the [SSR configuration and known limitations](https://github.com/onyxia-js/one-octane/blob/main/octane/README.md) before using host-specific features.

| What you want to do                                      | Public import and usage guide                                                                  |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Preview the camera and observe photo or video capture    | [`onyxia/camera`](../../src/camera/README.md) (experimental; iOS, Android, and web)            |
| View images and videos in a full-screen gallery          | [`onyxia/lightbox`](../../src/lightbox/README.md) (experimental)                               |
| Register an OS-wide desktop shortcut                     | [`onyxia/global-shortcuts`](../../src/global-shortcuts/README.md) (experimental; macOS only)   |
| Combine CSS Module classes and conditional classes       | [`onyxia/cx`](../../src/cx/README.md)                                                          |
| Render a virtualized data grid                           | [`onyxia/data-grid`](../../src/data-grid/README.md)                                            |
| Render a chart with named, selectable values             | [`onyxia/charts`](../../src/charts/README.md)                                                  |
| Send or stream a file through a one-time peer invite     | [`onyxia/iroh`](../../src/iroh/README.md) (experimental)                                       |
| Import individual Iconify or app-owned SVG icons         | [`onyxia/icons`](../../src/icons/README.md)                                                    |
| Give a card smooth corners that follow its size          | [`onyxia/smooth-corners`](../../src/smooth-corners/README.md)                                  |
| Select a crop in original image pixels                   | [`onyxia/image-crop`](../../src/image-crop/README.md)                                          |
| Extract a video poster from a local clip                 | [`onyxia/video-frame`](../../src/video-frame/README.md) (experimental; Android, iOS, macOS, and web) |
| Play an embedded video with app-owned controls           | [`onyxia/video`](../../src/video/README.md)                                                    |
| Play short overlapping sound effects                     | [`onyxia/sounds`](../../src/sounds/README.md) (experimental; web, iOS, Android, macOS, and Linux) |
| Record microphone audio as PCM WAV                       | [`onyxia/recorder`](../../src/recorder/README.md) (experimental; web, iOS, Android, and macOS) |
| Edit HTML with app-owned formatting controls             | [`onyxia/richtext`](../../src/richtext/README.md)                                              |
| Play and scrub Lottie JSON animations                    | [`onyxia/lottie`](../../src/lottie/README.md)                                                  |
| Play Pulsar haptics on iOS and Android                   | [`onyxia/pulsar`](../../src/pulsar/README.md)                                                  |
| Reorder a vertical list with drag handles                | [`onyxia/sortable-list`](../../src/sortable-list/README.md)                                    |
| Reveal an image and its surrounding content together     | [`onyxia/suspense`](../../src/suspense/README.md)                                              |
| Add opt-in motion, press feedback and focus rings        | [`onyxia/polish`](../../src/polish/README.md)                                                  |
| Use custom Onyxia controls                               | [`onyxia/controls`](../../src/controls/README.md)                                              |
| Style Button and Select with Panda                       | [`onyxia/pandacss`](../../src/pandacss/README.md) (experimental)                               |
| Use UnoCSS utility attributes in One                     | [`onyxia/unocss`](../../src/unocss/README.md) (experimental)                                   |
| Share or project reactive state                          | [`onyxia/valtio`](../../src/valtio/README.md)                                                  |
| Manage an editable draft and validation                  | [`onyxia/valtio/form`](../../src/valtio/form/README.md) (experimental)                         |
| Expose a named app operation or broadcast a notification | [`onyxia/app-commands`](../../src/app-commands/README.md)                                      |
| Expose selected commands as AI SDK tools | [`onyxia/app-commands/ai-sdk`](../../src/app-commands/ai-sdk/README.md) |
| Prompt and validate generated layouts | [`onyxia/json-render/catalog`](../../src/json-render/catalog/README.md) |
| Render generated layouts with One views | [`onyxia/json-render`](../../src/json-render/README.md) |
| Strip command metadata in production bundles             | [`onyxia/app-commands/bun`](../../src/app-commands/bun/README.md)                              |
| Add a native system tray item on macOS                   | [`onyxia/tray`](../../src/tray/README.md) (experimental; macOS only)                           |
| Add scoped in-app keyboard shortcuts and sequences       | [`onyxia/shortcuts`](../../src/shortcuts/README.md)                                            |
| Tune app values live through your own editor             | [`onyxia/tweaks`](../../src/tweaks/README.md)                                                  |
| Substitute async dependencies in development | [`onyxia/scenarios`](../../src/scenarios/README.md) (experimental) |
| Expose scenario controls to DevTools | [`onyxia/scenarios/app-commands`](../../src/scenarios/app-commands/README.md) (experimental) |
| Exclude scenario controls from production | [`onyxia/scenarios/bun`](../../src/scenarios/bun/README.md) (experimental) |
| Describe screenshot and video flows (experimental) | [`onyxia/gallery`](../../src/gallery/README.md) |
| Pick, read, and release temporary attachments            | [`onyxia/files`](../../src/files/README.md)                                                    |
| Render a controlled React file picker                    | [`onyxia/files/react`](../../src/files/react/README.md)                                        |
| Configure DevTools contributions                         | [`@onyxia-js/devtools`](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/README.md)                                              |
| Connect a development app to DevTools                    | [`@onyxia-js/devtools/bridge`](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md)                                |
| Pick and inspect live web elements                       | [`@onyxia-js/devtools/bridge/web`](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/web/README.md)                        |
| Add the built-in workspace tabs                          | [`@onyxia-js/devtools/workspace`](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/workspace/README.md)                          |
| Render the DevTools workspace and contribute tabs        | [`@onyxia-js/devtools/ui`](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/ui/README.md)                                        |
| Inspect Panda CSS calls in DevTools                      | [`@onyxia-js/devtools/styles`](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/styles/README.md)                                |

For grouped or stacked bars, import `{ Chart } from "onyxia/charts"` (experimental), pass `series={[{ name: "Actual", values: [{ x: "Jan", y: 12 }] }]}`, and use `onPress={({ series, index }) => selectBar(series, index)}` to identify the original value. Use `type="line"` with numeric or Date coordinates, or `type="pie" innerRadiusRatio={0.5}` for a donut.

For inline camera capture, import `Camera` from `onyxia/camera`, request access with `requestCameraPermissions()`, and wait for `onStateChange` to report `ready` before using its `CameraHandle`. Use `createCameraSession(handle)` for observable recording state and elapsed time, including completion or failure when the host ends a take. One owns the camera view and recording output. Inline camera capture is available on iOS, Android, and web. One does not currently expose cross-platform device selection, in-take camera switching, camera focus metering, interruption reasons, or desktop inline camera capture.

```tsx
import { useRef, useState } from 'react'
import type { CameraHandle } from 'onyxia/camera'
import { Camera, requestCameraPermissions } from 'onyxia/camera'

function CameraCapture() {
  const camera = useRef<CameraHandle>(null)
  const [active, setActive] = useState(false)
  return (
    <>
      <Camera ref={camera} style={{ flex: 1 }} active={active} codeTypes={[]} />
      <button
        type="button"
        onClick={async () => {
          const permission = await requestCameraPermissions()
          if (permission.granted) setActive(true)
        }}
      >
        Open camera
      </button>
    </>
  )
}
```

Omit `width` for a container-sized chart. Add `tooltip`, `crosshair`, or `onScrub={setPreview}` to show the value under a pointer or touch without committing a selection. Pair `selected={selection}` with `onPress={setSelection}` to keep the active mark highlighted.

Check maturity before adopting an API. The module links above lead to the usage guides and generated API references in this repository. In an installed package, the same guides live under `node_modules/onyxia/docs/`, for example `docs/valtio.md`. Check the version you actually use when copying examples.

## Build UI in One

For themed HTML defaults in a new app, add `import 'onyxia/reset'` once in the root layout. Buttons and fields inherit the font. Text fields, textareas and selects use the theme foreground and background together. For a transparent field on a custom surface, [set both colors](../../src/reset/README.md#keep-a-custom-field-surface) with `color: inherit; background-color: transparent`. See the [reset guide](../../src/reset/README.md). For Panda apps, use `globalCss: pandaReset` with `import { pandaPreset, pandaReset } from 'onyxia/pandacss/preset'` in [Panda config](../../src/pandacss/preset/README.md#theme-plain-html) instead. To [choose body line height by host](../../src/pandacss/preset/README.md#choose-body-line-height-by-host), use a CSS variable with a `normal` fallback and check native wrapping and field heights. For [compact controls](../../src/pandacss/preset/README.md#size-a-compact-composer-and-pill-button), set geometry in the recipe and keep the reset’s focus ring.

For opt-in interaction feedback on web, iOS and macOS, import `{ PressFeedback, usePressFeedback } from "onyxia/polish"` (experimental). In a component, render `<PressFeedback><button onClick={save}>Save</button></PressFeedback>` or call `const { props } = usePressFeedback({ haptic: "selection" })` and spread `props` onto an existing button. For keyed entrances and exits, import `{ Presence } from "one/ui"` and `{ transitions, Swap, AutoSize, useAnchorOrigin } from "onyxia/polish"`. Render `<Presence>{open && <aside key="hint" {...transitions.fade()}>Ready</aside>}</Presence>`. Call `useTransitions()` for the same recipes with scoped motion preferences. Use `Swap` for changing labels, `AutoSize` for intrinsic dimensions and `useAnchorOrigin` for positioned panels. Wrap a subtree in `<PolishProvider motion={{ speed: 1.2 }} press={{ scale: 0.98 }}>` for shared defaults. Use `composeProps` for host bindings and `useMotionTweaks()` under the development TweakProvider for live tuning. The [Polish guide](../../src/polish/README.md) covers motion preferences, drag dismissal and coordinated selections.

For image and video galleries, import `{ Lightbox, useLightbox }` from `onyxia/lightbox` (experimental). Assemble a custom layout with `<Lightbox.Root media={media}>`, `Lightbox.Trigger`, and `Lightbox.Content` containing `<Lightbox.Viewport><Lightbox.Media /></Lightbox.Viewport>`. Use `<Lightbox.Thumbnails orientation="vertical" />` for a sidebar, or bind the `onyxiaLightbox` Panda recipe with `createSlotControl` and pass `unstyled`. When an image tap hides the toolbar, the Show controls button restores it; localize that action with `labels={{ showControls: "Mostrar controles" }}`. Call `useLightbox({ media })`, spread `gallery.getTriggerProps(index)` on a button, and pass `gallery.getTrigger`, `gallery.isOpen`, `gallery.index`, `gallery.setOpen`, and `gallery.goTo` to `Lightbox`. Set `showThumbnails` for a selectable strip, or use `renderControls` and `useLightboxInteraction` for app-owned controls and viewport behavior. Read the hook’s `zoomed` state for app-owned controls. Bind its `motion` values to One’s `motion` prop and set `trackMotionInReact: false` to avoid gesture-driven React updates. Pass `finalFocusRef` to choose the element focused after closing, and `transition={{ duration: 300 }}` to set thumbnail transition duration in milliseconds, or `transition={{ type: "spring", stiffness: 180, damping: 24, mass: 1 }}` for a physical spring. Set `triggerScroll` to `"instant"` or `false` to change how the selected trigger is kept in view. Image entries can provide `srcSet` and `sizes` for responsive sources on web; video entries can provide `poster` for the player and swipe previews. Use `renderVideoControls` to replace or hide a video transport while receiving its `onyxia/video` controller. Use `labels` to localize built-in controls and pass React content in `caption`. Failed images offer retry; observe failed attempts with `onImageError`. Thumbnail transitions account for available cover or contain crops and clipping ancestors; when a native host has no computed-style API, the animation uses the trigger bounds and a centered cover crop. Image and video surfaces support swipe paging and drag dismissal; image gestures also support spring settling and pan momentum. The [lightbox guide](../../src/lightbox/README.md) covers video playback, gesture options, and host limitations.

For embedded playback, import `{ Video, VideoControls, useVideo } from "onyxia/video"` (experimental). Use `<Video src={clipUrl} surfaceStyle={{ height: 220 }} />` for playback, a seek slider, and five-second seek buttons. For a custom layout, call `const player = useVideo({ src: clipUrl })`, render `player.surface`, and wire controls such as `<button onClick={player.play}>Play</button>`. You can call `player.seekTo(30_000)` before rendering the surface to cue the current clip. Import `useSnapshot` from `onyxia/valtio` and [subscribe in each control](../../src/video/README.md#subscribe-inside-each-control) with `const state = useSnapshot(player.state$)`. Use `state.muted` for mute and `state.seeking` for pending feedback. Direct proxy reads do not subscribe. Use `<VideoControls player={player} labels={{ play: "Reproducir" }} />` to localize the standard transport. Pass [button icons](../../src/video/README.md#use-icons-on-playback-buttons) with `icons={{ play: <Play aria-hidden />, pause: <Pause aria-hidden /> }}` to keep those accessible labels and show icons during playback. Observe timing with `<Video src={clipUrl} onTimeUpdate={({ position }) => savePosition(position)} />`. With `useVideo`, use `state.started && state.frameReady` to decide when to remove an app-owned poster on hosts that report frame readiness. Use `player.currentTime()` and `player.duration()` for imperative timing reads. Call `player.reload()` to retry the current URL after a failure. For a clip shipped with the app, use a static asset import such as `import clipUrl from "./lesson.mp4"` and pass that URL to `Video`. Check the host capability flags before offering playback, mute, or stretch-to-fill. Linux and Windows need a One runtime with the corresponding inline video backend or an app-owned adapter such as `<Video src={clipUrl} adapter={adapter} />`. See the video guide for a complete adapter example. Import `useVideoControlVisibility` from `onyxia/video` and call `const transport = useVideoControlVisibility({ playing: player.state$.playing })` to auto-hide custom transport while playing. Render it when `transport.visible` and wire a reveal button to `transport.toggle`.

For a controlled crop, import `{ ImageCrop } from "onyxia/image-crop"` (preview) and pass `crop={crop}` and `onChange={setCrop}`. The callback returns original-image pixel coordinates. Use `id="avatar-crop"` and `aria-label="Avatar crop"` to identify and name the default editor. For custom markup, call `useImageCrop({ ...options, sourceKey: src })` and spread `targets.move` or `targets.se` onto your own buttons. Use `createCenteredCrop(image, limits)` for the initial selection and `getCropPixelBounds(crop, image)` before encoding. Use `renderControls` beside the default viewport or `editor.nudge("move", 8, 0)` in a headless editor for buttons that edit without dragging. Pass a URI and pixel dimensions from `One.ImagePicker.launchLibrary({ mediaTypes: "images" })` for a picked photo. For a URL with unknown dimensions, start with `imageWidth={0}` and `imageHeight={0}` and set them from `onImageLoad={setSize}`. Increment `resetKey` with an app-driven replacement to discard a pending or active drag.

For Tiptap-compatible rich-text editing on web and native One hosts, import `{ RichTextEditor }` from `"onyxia/richtext"` (experimental) in a shared route. Pass `defaultHTML={draft}` and `onChange={saveDraft}`, then use `onStateChange={setToolbarState}` for app-owned controls and await commands such as `await editor.current?.apply("bold")`. Style the shared editing surface with `className` and your app's CSS Module. Target `.onyxia-richtext-content` for the visible document on every host. Native editing uses the built-in StarterKit schema and ProseMirror history, but paste is plain text and Tiptap input rules, paste rules, automatic link detection, and custom extension plugins are not run yet.

For [Lottie playback](../../src/lottie/README.md), import `{ Lottie, useLottie }` from `onyxia/lottie` (experimental). Use `<Lottie source={{ url }} playing={false} progress={0.5} />` or call `const player = useLottie({ source: { url } })` and render `<div ref={player.attach}>{player.surface}</div>` with host dimensions. Both automatically use SVG on web and native views on Android, iOS and macOS. Rebuild the native app so One resolves Lottie from the imported renderer’s Android manifest or Swift package. Linux and Windows have no built-in renderer. Custom engines remain optional overrides.

For iOS and Android haptics, import `{ playHaptic }` from `"onyxia/pulsar"` (experimental) and call `await playHaptic("success")` from an interaction handler. One discovers the native implementation and Android Maven dependency from imports. Pass the same preset or custom `HapticEffect` pattern to Polish’s `haptic` option for pointer-down feedback.

For microphone recording, import `{ createAudioRecorder }` from `"onyxia/recorder"` (experimental). Declare `native.app.audio.microphone` in the One app configuration, call `start()` from a user interaction on web, and use `subscribe()` for recording state, elapsed duration, and meter level. `stop()` returns portable 16-bit PCM WAV bytes and native hosts also return a cache path that the app must delete after its final use. For long takes, use `createFileRecorder()` and `await recorder.start({ maxDurationSeconds: 600 })`. Call `stop()` on user request or when state reaches `limited`. The file recorder returns a cache path without WAV bytes and requires origin-private storage on web. Capture pauses when the app or page backgrounds. Linux and Windows report unsupported because the supplied One hosts do not expose PCM recording.

```ts
import { createAudioRecorder } from 'onyxia/recorder'
import { One } from 'one'

const recorder = createAudioRecorder()
await recorder.start()
const take = await recorder.stop()
await upload(take.bytes, { type: take.mimeType })
if (take.path) await One.FileSystem.delete(take.path)
recorder.dispose()
```

For a virtualized grid, import `{ DataGrid } from "onyxia/data-grid"` (experimental) and pass `options={{ data, columns, getRowId }}`. Use `aria-labelledby="people-title"` and `aria-describedby="people-keys"` to reference app-owned headings and instructions. To share a grid with custom controls, call `const grid = useDataGrid(options)`, render `<DataGrid grid={grid} label="People" />`, and read `const { sorting } = useSnapshot(grid.state$)` from `onyxia/valtio` in a sorting control. Call actions on `grid.table`. Configure page size and filter defaults in the hook. Replace controlled fields immutably. For custom rendering, subscribe with `useSnapshot(grid.state$)` and read `grid.table.getRowModel().rows`. Use `useGridKeyboard({ rows, columns, listRef })` to bind the shared grid keyboard behavior to custom markup. Pass `request={{ status: "loading" }}` to announce remote requests while retaining existing rows. Use `useGridRequest(query, loadPeople, 'Could not load people')` for an abortable loader with retained data and retry. Pass `{ initialData: prefetchedPeople, revalidateOnMount: true }` to show existing results while fetching newer data. Pass `{ enabled: accountId !== undefined }` as the fourth argument to wait until the app has the required query inputs. Set `dataScope: accountId` to clear retained rows on a dataset change. Pass `refresh={{ refresh: refetch }}` for a refresh button and One pull-to-refresh on supported hosts. Pass `loadMore={{ hasMore, load: requestNext }}` to append rows from the virtual scroll edge or a button. Add `pinRows` for controls that keep chosen rows above or below the scrolling body. Use `getGridRowPinning(row)?.setPosition("bottom")` to move a row in a custom control. Store `captureGridRowPinning(table)` and use `resolveGridRowPinning(table, saved)` to restore eligible loaded rows in the same edge order. Use `gridRef.current?.scrollToRow(id)` or `gridRef.current?.scrollToColumn(id)` to reveal a row or column by stable ID. Use `searchDebounceMs={200}` and `onSearchPendingChange={setSearchPending}` for remote search. Pass `renderSearch={(_filters, _defaults, draft) => <SearchField draft={draft} />}` to share debouncing and Clear filters with an app-owned input, or use `useGridSearchDraft(appliedSearch, updateSearch, 200)` in a fully headless renderer. Add `searchShortcut` with `search` and `keyboardNavigation` to focus search with Slash and return to the grid with Escape. Enable `keyboardNavigation` for arrow-key movement across virtualized data, selection, and action cells. Add `focusNearestRow` to keep focus at the previous displayed position when the focused row disappears. Pass `recoverFocusedRow={(rowId, table) => findRelatedRow(rowId, table)?.id}` to choose a displayed replacement by app rules. With `selection`, Ctrl+A or Cmd+A selects eligible rows on the current page. Store `gridRef.current?.getLastFocusedCell()` to preserve the last displayed data cell with a saved view. Use `gridRef.current?.focusCell({ rowId, columnId })` to reveal and focus a body cell from app UI. Press F2 to enter a cell control and Escape to return to the cell. Use `onEditCell={(cell) => openEditor(cell)}` to start an app-owned editor directly when F2 is pressed. Tab and Shift+Tab move through mounted controls in the current row and then leave the grid. Set `filterFn: "inNumberRange"` for default minimum and maximum inputs. Set `filterFn: gridDateRangeFilter` for calendar-date columns and use `parseGridDateRange(start, end)` to validate custom date bounds. Set `filterFn: gridBooleanFilter` for an Any, Yes, or No filter on a boolean column. Use `renderColumnFilter` to replace them or supply a custom picker. In a custom range component, use `useGridRangeDraft(value, setValue, 'number')` to share validation, pending status, and resets. Set `filterFn: gridFacetFilter` on a scalar column and enable `columnFilters` for counted multi-select facets. The default picker searches long lists, and app-owned pickers can call `getGridColumnFacets(filter).search(text)`. Use `facets.setSelectedMany(facets.search(text).map(({ value }) => value), true)` to select the matches and preserve selections outside the search. Use `getGridFacetSearch(facets, text, formatChoice)` for shared matching choices and bulk-action availability. Pass `facetCounts={new Map([["team", new Map(teamCounts)]])}` to use server counts with the default picker. Use `renderSearch` and `renderSortControls` to replace individual toolbar controls. Spread `useGridDisclosure()` bindings on a custom sort or facet trigger and panel to share Escape and focus restoration. Use `renderClearFilters={(clear) => <ResetFilters onClick={clear} />}` to replace the clear action in the toolbar and filtered empty state. Use `getGridFilters(table).clearSearch()` to preserve applied column filters, or customize the built-in action with `renderClearSearch`. Add `activeColumnFilters` to display applied values and individual clear actions for all column filters, or use `getGridActiveColumnFilters(table)` in a headless renderer. Use `getGridHiddenFilters(table)` to list and clear filters on hidden columns, or use `renderHiddenFilters={(filters, defaults) => <HiddenFilters filters={filters}>{defaults}</HiddenFilters>}` to customize the default notice. Use `getGridFilters(table).setSearch(query)` to search from a custom toolbar and reset the page. Bind `disabled={!filters.canSearch}` to honor the current filtering permissions. Set `direction="rtl"` for mirrored column layout and navigation. Add `renderRowActions` or `renderSelectionActions` for app-owned workflows. Pass `onRowReorder={setData}` to offer manual Earlier and Later moves in flat client-owned data. Add `dragRows` and `rowHeight={48}` for shared pointer and keyboard sorting in the virtual body. Set `rowReorderPolicy={{ isDisabled, canMove }}` to constrain every manual move. Use `onRowDragEvent` and `renderRowDragStatus` to customize feedback for pickup, movement, drop, and cancellation. Read `getGridSelection(table).ids` from a custom bulk toolbar to include explicit selections across server pages. Call `getGridSelection(table).getUnloadedIds()` or read `unloadedIds` from `renderSelectionActions` to identify selected records the app still needs to load. To check which of those selections still exist on the server, send `{ selectedIds: getGridSelection(table).ids }` to an app-owned endpoint. Call `selection.clearIds(missingIds, { ifUnchanged: true })` to clear only the unavailable IDs from that selection snapshot. Use `getGridSelection(table).getDisplayedIds()` for selected rows in the current page and pinned regions, or call `getGridSelection(table).clearDisplayed()` to clear just those selections. Use `getGridMatchingSelection(loadedIds, excludedIds)` and `renderSelectionSummary` for app-owned all-matching selection. Use the exclusions set returned from `updateExclusions(update)` to track preview validity across checkbox updates. Use `setGridRowRangeSelected(table, anchorId, targetId)` to add the displayed range to selection. In the default grid, Shift-click or press Shift+Space on a selected row to clear its range. Use `getGridColumnSteps(table, columnId, "reorder")` for app-owned move buttons. Use `renderColumnSettings={(table) => <ColumnMenu table={table} />}` with `getGridColumnSettings(table, "name")` and `useGridColumnWidthDraft(columnId, settings)` for an app-owned column menu. Call `getGridColumnSettings(table, "name")?.resetWidth?.()` to restore just that column’s initial width. Use `getGridColumnSettings(table, "name")?.setWidth?.(208)` to apply a width within its current limits. Set `options.isMultiSortEvent` to customize how headers add a secondary sort. In a custom header, bind `onClick={sort.toggleFromEvent}` and append `sort.labelSuffix(messages)` to the button label. Use `renderHiddenSorts={(sorts, defaults) => <SortNotice count={sorts.length}>{defaults}</SortNotice>}` to customize the hidden-sort notice. Read `getGridSortControls(table).columns` to build a custom panel for sortable groups and columns. Enable `sortControls` for touch-friendly multi-column sorting and changing sort priority, or call `getGridColumnSort(table, "name")?.setDirection("desc")` from a custom control. Save a query including column grouping with `captureGridQuery(table)` and pass the result of `resolveGridQuery(table, saved, validation)` to the app’s controlled query setter. If validation drops part of the saved query, `restored.pagination.pageIndex` starts at zero. Increment `searchResetKey={queryRevision}` alongside a successful restore to discard an unapplied search draft, and pass `columnFilterResetKey={queryRevision}` to discard unapplied built-in column ranges. Use `onColumnFilterPendingChange={setColumnFilterPending}` for actions that depend on the applied ranges. The `/data-grid?saved-query` sandbox stores snapshots with `One.Storage.setItem(key, JSON.stringify(snapshot))`. The remote sandbox shares them with `new URLSearchParams({ view: JSON.stringify(snapshot) })`. Save preferences with `captureGridColumnLayout(table)` and validate them on load with `resolveGridColumnLayout(table, saved)`. For a renamed column, pass a map such as `new Map([["name", "fullName"]])` to layout restore or as `columnAliases` to query validation. Use `migrateColumnFilter: (id, value) => convertLegacyFilter(id, value)` to update a saved filter before validation. Pass `pageSizes: [10, 25, 50]` to restore a supported size when opening a saved query. Use `captureGridView(table)` and `resolveGridView(table, saved, validation)` to persist query and layout together. Snapshots record known column IDs so restore keeps initial order and pin positions, sizing, and visibility for newly added columns. The `/data-grid-layout` sandbox saves snapshots in `One.Storage` and seeds controlled `options.state` so Reset columns uses the app defaults in `options.initialState`. Set `rowMeasurement="exact"` when distant jumps should account for variable row heights. Use app-owned `expandedIds.has(row.id)` in a cell details disclosure so its state survives virtualization. The variable-height sandbox uses `gridRef.current?.scrollToRow("1", { animated: true, viewPosition: 0 })` to return to the start. Use `useGridCellEditor(save)` to keep a draft when its virtual row unmounts. Use `editor.dirty` to detect unsaved changes, and pass `{ baseline: currentValue }` to `begin` when opening with pasted data. The save callback receives `(draft, signal, baseline)` so the app can send the expected original value for a conditional write. Check `await editor.commit()` before advancing after a save. Cancellation returns false promptly. In an app-owned editor, call `event.preventDefault()` before canceling on Escape and use `gridRef.current?.focusCell(edit)` to return to the cell. Pass `messages={{ search: "Buscar personas" }}` to localize built-in controls. Use `onCopyCell={(cell) => copyValue(cell.getValue())}` with keyboard navigation to handle Ctrl+C or Cmd+C on the focused data cell. Use `onPasteText={(cell, text) => startDraft(cell, text)}` to receive text from browser paste events. Use `onPasteCell={(cell, source) => startPaste(cell, source)}` to handle Ctrl+V or Cmd+V through an app-owned draft. Return true when the app uses the shortcut. Use `exportGridCsv(table, { rows: "selected", columnIds: ["name", "team"] })` to export loaded selections with an explicit set of columns, then call `One.Clipboard.setString(csv)` from an app-owned copy button. Use `saveStreamAs("people.csv", streamGridCsv(table), { maxBytes })` to write grid CSV without collecting the file in memory. Pass the same `signal` to both for a cancellable local export. Use `onProgress: setProgress` to show rows generated against the captured total. For server-wide export, send `{ selectedIds: getGridSelection(table).ids }` for explicit selections or the query and exclusions for an all-matching selection. Stream the backend response into `saveStreamAs(name, source, { maxBytes, signal })` and pass the same signal to `fetch(url, { signal })` so a cancel action stops both operations. If there is no streaming save picker, the remote sandbox collects a size-limited CSV and offers `download(name, bytes, { mimeType: "text/csv" })` from a separate click. Use `exportGridCsv(table, { rows: approvedIds })` for a specific set of loaded rows in caller order. Use `exportGridCsv(table, { rows: 'filtered-records' })` to include matching records inside collapsed groups and omit group summaries. Pass `orderedColumnIds: ["team", "name"]` to use report field order and include those fields if hidden. Use `exportGridCsv(table, { rows: "displayed" })` to include pinned rows in display order. Add `pageNavigation` alongside `pagination` to jump to known pages. Call `getGridRowPage(table, rowId)` to locate a loaded row in the current client-side results before navigating. Customize the range error with `messages={{ invalidPage: formatPageRange }}`. Pass `rowIndexOffset={response.rowIndexOffset}` for accessible numbering across variable-size server pages. Pass `resetScrollOnQueryChange={false}` to preserve scroll anchoring after sorting or filtering. Use `renderPagination={(paging) => <Pager paging={paging} />}` to customize paging with the shared request and cursor state. Call `useGridPageJumpDraft(paging)` in a custom pager to share page-entry validation and draft resets. Use `getGridPagination(table, { hasNextPage }).next()` with a fully headless renderer. Use `getGridPageSelection(table)` for custom page selection controls. Use `columnOverscan={2}` and `rowHeight={36}` for wide, horizontally virtualized grids. Pass `styles={{ cell: { paddingInline: 10 } }}` to style the aligned cell wrappers. Set `cell: StatusCell` on a column to render a React component with the TanStack cell context. Use `renderEmpty={(state, defaults) => state.reason === "empty" ? <AddPerson /> : defaults}` to customize empty results. Call `state.lastPage?.()` from a custom empty state when `state.reason === "page"` to recover to the latest known last page, even when `options.keepPinnedRows` keeps pinned rows visible. Add `expansionControls` to show bulk expand and collapse actions in a grouped grid. Use `getGridRowExpansion(row)?.setExpanded(true)` to open a group from a custom control. Use `expandGridRowAncestors(table, rowId)` to open the full loaded path to a collapsed descendant. Use `captureGridExpansion(table)` and `resolveGridExpansion(table, saved)` to persist open branches. Pass `treeGrid` alongside `options.getSubRows` for nested rows with hierarchy semantics. On server-paged trees, use `getTreeRowPosition={(row) => row.original.siblingPosition}` to supply a one-based sibling index and count. Enter toggles a parent, and the horizontal arrows on the hierarchy cell expand, collapse, and move among visible branches. A collapsed branch returns focus to its visible ancestor when the focused child disappears. Pass `recoverRow` to `useGridKeyboard` to use this pattern in custom markup. For lazy branches, use `getRowCanExpand` and load children from controlled `expanded` state.

For controlled vertical reordering, import `{ SortableList } from "onyxia/sortable-list"` (preview) and pass `items={items}` and `onReorder={setItems}`. Use stable IDs with `getId`, supply the scroll container through `renderViewport`, and bind your row and handle in `renderItem`. Use `onSortEvent` to announce position changes in a live region. For persistence, `onReorder(next, move)` supplies the moved ID and its new neighbors. For windowed lists, pass `itemLayouts` and `renderRange` to keep the visible window and the active row mounted. Use `getMoveProps(id, "up")` in the viewport renderer for reorder controls outside the scroll area. With One’s virtual list, set `scrollAdapter={{ readOffset, scrollTo, readContentHeight }}` and pass `retainedIndices` to `pinnedIndices`. Use `renderRange="external"` with `renderRowAt(index)` for on-demand rows.

### Add scoped in-app shortcuts

Use `onyxia/shortcuts` for chords, sequences, scopes, predicates, recording, and user remapping. Keep ordinary actions and menu shortcuts in One's `defineCommands` and `useCommand`. A focused One element can forward keyboard events to the headless runtime; browser `Document` or element targets can attach listeners directly. Read the [shortcuts guide](../../src/shortcuts/README.md) for capability results, reserved-key policy, and cleanup.

```tsx
import { useEffect } from 'react'
import type { ShortcutRuntime } from 'onyxia/shortcuts'

export function ProjectBindings({ shortcuts, openProject }: {
  shortcuts: ShortcutRuntime
  openProject: () => void
}) {
  useEffect(() => {
    const binding = shortcuts.bind({ sequence: 'g p', handler: openProject })
    return () => { binding.dispose() }
  }, [shortcuts, openProject])
  return null
}
```

### Register system-wide shortcuts on macOS

Use [`onyxia/global-shortcuts`](../../src/global-shortcuts/README.md) for OS-level hotkeys that reach a macOS app while another app is active. Check `getGlobalShortcutSupport()` before offering the setting and dispose the registry with its owner. One commands remain the choice for foreground app commands. Linux, web, iOS, and Android report unsupported; Linux needs a GTK/D-Bus extension in One before the XDG portal can be used.

```ts
import {
  createGlobalShortcuts,
  getGlobalShortcutSupport,
} from 'onyxia/global-shortcuts'

const support = await getGlobalShortcutSupport()
if (support.supported) {
  const shortcuts = createGlobalShortcuts()
  function openQuickEntry() {
    console.log('Open quick entry')
  }

  const result = await shortcuts.register({
    id: 'quick-entry',
    accelerator: 'Mod+Shift+Space',
    onPress: () => openQuickEntry(),
  })
  if (!result.ok) console.warn(result.error.message)
  // Call await shortcuts.dispose() when the owning service ends.
}
```

### Add a system tray item on macOS

Use [`onyxia/tray`](../../src/tray/README.md) for a native AppKit status item with host-rendered menus and app-owned actions. The supplied One host currently exposes tray support on macOS only; Xplat's GTK and Windows backends do not have a One tray extension point. Set `lastWindowClosed: 'stay'` when the app should keep running after its final window closes, then release both the tray and residency handle with their owner.

```ts
import { defineDesktop, openWindow } from 'one/desktop'
import { createTray, getTrayAvailability, keepAppResident } from 'onyxia/tray'

export default defineDesktop({
  lastWindowClosed: 'stay',
  windows: { main: { route: '/', size: [900, 650] } },
})

const support = await getTrayAvailability()
if (support.available) {
  const residency = await keepAppResident()
  const tray = await createTray({
    id: 'workspace',
    icon: { type: 'named', name: 'tray.full' },
    onActivate: () => void openWindow('main'),
    menu: [
      {
        type: 'action',
        key: 'show',
        label: 'Show Workspace',
        onSelect: () => void openWindow('main'),
      },
    ],
  })
  // On shutdown, call await tray.destroy() and await residency.release().
}
```

### Import icons at build time

For Iconify icons, install a collection such as `bun add -d @iconify-json/heroicons` and register `iconsPlugin()` from `onyxia/icons` in `bun.plugins` in `one.config.ts`. Follow the [icons guide](../../src/icons/README.md) for the app's TypeScript declaration. The build reports missing icons.

```tsx
import CheckIcon from 'icons:heroicons/check'

export function Confirm() {
  return (
    <button aria-label="Confirm">
      <CheckIcon aria-hidden />
    </button>
  )
}
```

### Add UnoCSS to One

Install the optional peers and register `unoCSSPlugin()` from [`onyxia/unocss`](../../src/unocss/README.md) in `bun.plugins`. Import `onyxia:uno.css` from a shared route or layout, and add `/** @jsxImportSource react */` to files using attributes such as `<div p="x-4 y-2">`. The plugin supplies React's JSX prop types and generates CSS during the build.

### Use Panda CSS controls

Add `pandaPreset` from [`onyxia/pandacss/preset`](../../src/pandacss/preset/README.md) (experimental) to your Panda 2 config. After running `bunx panda build`, bind controls at module scope. For static classes from an app-owned `*.style.ts` file, use `createButton(styles.submit)` and `createControl(TextInput, styles.field)` from `onyxia/pandacss`. Apply generated Panda patterns such as `stack()` and `hstack()` directly to semantic elements with `className`, as in the [sign-in form](../../src/pandacss/README.md#bind-static-classes-from-an-app-stylesheet). Pass a recipe for typed `variants`. Use slot recipes with `createSelect` and `createSlotControl`. Apps can change recipe defaults, redefine or add typed variant axes, and override each instance with Panda classes. Select defaults to `presentation="auto"`: small touch screens use an Onyxia-rendered sheet, while other hosts use the anchored listbox. This is custom UI, not a platform picker or system actionsheet. Follow the [Panda CSS guide](../../src/pandacss/README.md) for setup and recipe names.

```tsx
import { TextInput } from 'onyxia/controls'
import { createControl, createSelect } from 'onyxia/pandacss'
import {
  onyxiaSelect,
  onyxiaTextInput,
} from '../styled-system/recipes/index.mjs'

const ProjectInput = createControl(TextInput, onyxiaTextInput)
const Select = createSelect(onyxiaSelect)

export function ProjectSettings() {
  return (
    <>
      <ProjectInput label="Project" variants={{ size: 'lg' }} />
      <Select
        label="Notifications"
        presentation="auto"
        options={[{ value: 'daily', label: 'Daily' }]}
      />
    </>
  )
}
```

### Replace the default component markup

For handles on a shared graph, call `useXYPad(options, { ref: graphRef, begin: () => !dragging })` from [controls](../../src/controls/README.md#drag-a-handle-across-a-larger-graph). For an app-owned [lightbox viewport](../../src/lightbox/README.md#render-an-app-owned-viewport), use `canInteract` to pause input during transitions and `canStartGesture` to exclude interactive children.

- For [custom choices](../../src/controls/README.md#build-a-searchable-picker), bind `useSelect` rows with `row.props`, `useSegmentedControl` radios with `getInputProps(item)`, and `useTabs` buttons and panels with `getTabProps(item)` and `getPanelProps(item)`.
- For [custom sortable rows](../../src/sortable-list/README.md#bind-a-custom-viewport-and-rows), map `useSortableList` indices to children keyed by `list.ids[index]`. Call `useSortableRow(list, index)` inside each child.
- In [controls](../../src/controls/README.md), spread `useCalendar({ mode: 'range' }).getDayProps(day)` on day buttons and use the previous and next button props for paging. Spread `rootProps` and `triggerProps` from `useDateRangeInput` for dismissal and focus return.
- For `useTypeahead` and `useTokenizer`, bind `rootProps`, `labelProps`, `inputProps`, `listProps` and `getOptionProps(option)` together. Both highlight the first enabled match. Pass a picker to `useColorArea(picker)` and `useColorField(picker)` for custom color controls. Call `replay()` from `useEasingEditor` to capture a preview curve. To keep the graph and replay button, pass [`renderPreset` to `EasingEditor`](../../src/controls/README.md#replace-the-preset-selector) to customize the preset selector.
- Use [useFileInput](../../src/files/react/README.md#render-a-custom-attachment-field) for controlled transfers, removal and focus. For [command palettes](../../src/app-commands/palette/README.md#build-an-inline-command-list), `useCommandPalette({ commands })` provides input, list and item bindings without a provider.
- For [grids](../../src/data-grid/README.md#window-custom-columns-and-reset-range-drafts), spread `useGridColumnWindow(table, { columnOverscan: 2 }).scrollProps` onto a horizontal Scroll and pass its `keyboardProps` to `useGridKeyboard`. Pass `useGridFilterDrafts().columnFilterDrafts` as the fourth argument to `useGridRangeDraft` outside DataGrid.
- For [lightboxes](../../src/lightbox/README.md#build-a-custom-image-viewer), pair `useLightboxViewer(props)` with `useLightboxContent(viewer)` on One’s focus scope. Use [`player.getSeekProps(state)`](../../src/video/README.md#bind-an-app-owned-seek-slider) on a custom slider for seconds-based seeking.

### Use custom Onyxia controls

The experimental `onyxia/controls` module combines React state, One elements, and `one/ui` primitives. Date and time fields have keyboard-editable segments. Menus, dialogs, sheets, popovers, and tooltips render inside the app. Use `className` to style the surface on every host. Bottom sheets accept a downward pull from their content once scrolling reaches the top. Use `snapHaptics` for sheet feedback, `animateSize` for changing content, and `motion={{ preset: 'fadeScale' }}` for a scaled entrance. Toasts swipe away by default. Bind One values with `motion={({ openProgress }) => ({ surface: { scale: openProgress } })}` or disable transitions with `motion={false}`. See [animated parts](../../src/controls/README.md#animate-surfaces-and-individual-parts) for thumb, accordion and tab bindings.

```tsx
import { Select, Switch, TextInput } from 'onyxia/controls'
import { css } from '../styled-system/css/index.mjs'

export function Preferences() {
  return (
    <section>
      <TextInput
        label="Project name"
        classNames={{ input: css({ borderColor: 'onyxia.primary' }) }}
      />
      <Switch label="Send reminders" defaultChecked />
      <Select
        label="Tags"
        multiple
        searchable
        selectAll
        clearable
        options={[{ value: 'inbox', label: 'Inbox' }]}
      />
    </section>
  )
}
```

For multiline notes, `TextArea` keeps a fixed height by default. To [grow as lines wrap](../../src/controls/README.md#grow-a-text-area-as-lines-wrap), override `height` with `auto`, set `fieldSizing` to `content`, and include padding and borders in the line-based height bounds.

For search-as-you-type suggestions, import `{ Typeahead }` from `"onyxia/controls"` and render `<Typeahead label="City" options={[{ value: "nyc", label: "New York" }]} />`. Pass `loadOptions(query, signal)` to fetch suggestions remotely. Set `dataScope={accountId}` on Typeahead or Tokenizer to reload results when accounts change. Key the component by account to reset uncontrolled selections too. For custom tokens, call `useTokenizer({ options })` from the same module and render `tokens.selected` and `tokens.suggestions.results` with your own controls. For multiple removable selections, import `Tokenizer` from the same module and render `<Tokenizer label="Cities" options={[{ value: "nyc", label: "New York" }]} />`.

For inline date selection, import `Calendar` from `"onyxia/controls"` and render `<Calendar label="Departure" defaultValue="2026-12-15" />`. Use `mode="range"` to select two endpoints. For a range field with an anchored calendar, import `DateRangeInput` and render `<DateRangeInput label="Stay" onValueChange={saveStay} />`. For a custom trigger and presets, call `const field = useDateRangeInput({ minDays: 2 })` from the same module and render `<Calendar {...field.calendarProps} />`.

For a fixed-length code, import `PinInput` from `"onyxia/controls"` and render `<PinInput label="Code" length={4} onComplete={verify} />`. Add `secure` to mask the code. Web forms check the length of prefilled codes too. Partial codes are omitted from form data. Allow partial matches in `pattern` because it filters every edit. For custom slots, call `const pin = usePinInput({ length: 4, secure: true })` from the same module, render `pin.slots`, and spread `pin.inputProps` on one labeled input.

For a half-star rating, import `InputRating` from `"onyxia/controls"` and render `<InputRating label="Experience" step={0.5} onValueChange={saveRating} />`. Pass `readOnly` and a numeric `value` to display an average.

For a [timeline preview](../../src/controls/README.md#preview-a-timeline-position), import `Slider` from `onyxia/controls`. Bind `value={seconds}`, `max={duration}` and `onValueChange={seek}`. Pass `onTrackPreview={setFraction}` to display a separate time using `duration * fraction`. Hide it when the fraction is `null`. Presses and drags still seek.

For [animation tools](../../src/controls/README.md#tune-animation-and-artwork), import `ProgressEditor`, `SeedInput`, `Monitor`, `PathEditor`, and `parseGradient` from `onyxia/controls`. Use `<Slider label="Window" defaultValue={[20, 80]} dragRange />` to move both endpoints together.

For [custom editor markup](../../src/controls/README.md#reuse-editor-interactions-in-custom-markup), use `useCoordinateField` for decimal drafts. Pass `useSnapshot(controller.state$)` to gradient `getCssProps` and `getStopProps` or path `getPath`. For [Panda artwork controls](../../src/pandacss/README.md#style-artwork-and-animation-controls), bind generated slot recipes with `createSlotControl(AngleInput, onyxiaAngleInput)` and override parts through `classNames`.

For artwork settings, import `Stepper`, `VectorInput`, `AngleInput`, `AnchorPicker` and `GradientPicker` from `onyxia/controls`. Use `<VectorInput label="Size" defaultValue={[120, 80]} linked />` for proportional edits. See [artwork properties](../../src/controls/README.md#edit-artwork-properties) for the public hooks and CSS output.

For color editing, import `ColorPicker` from `"onyxia/controls"` and render `<ColorPicker label="Brand color" defaultValue="#0088cc" onValueCommit={saveColor} />`. Use `useColorPicker({ defaultValue: "#0088cc" })` for a standalone editor or `useColorPickerContext()` inside the picker to share state with its color subparts.

For a link preview, render `<HoverCard href="/people/ada" content="Verification workflow maintainer">Ada</HoverCard>` from `"onyxia/controls"`. Hovering or keyboard focus reveals the preview.

For a bounded measurement, render `<Meter label="Storage used" value={6} max={10} showValue />` from `"onyxia/controls"`.

For a checkbox row, render `<CheckboxInput label="Product updates" checked={checked} onChange={(event) => setChecked(event.currentTarget.checked)} />` from `"onyxia/controls"`. Use `<CheckboxList label="Channels" options={channels} onValueChange={setChannels} />` for several checked values. Use `<RadioList label="Primary channel" options={channels} onValueChange={setPrimary} />` to pick one.

For form labels and validation feedback, render `<Field label="Display name" name="displayName"><TextInput /></Field>` using `Field` and `TextInput` from `"onyxia/controls"`.

For one expandable section, render `<Collapsible trigger="Details"><p>Delivery information</p></Collapsible>` from `"onyxia/controls"`.

Use `<Accordion sections={sections} />` for related disclosure panels.

For an app-owned picker, use `ComplexSelector` from `"onyxia/controls"`. Pass `renderValue` and render your options as children, calling the supplied `select(value)` when the user chooses a value.

For a searchable action dialog, import `CommandPalette` from `"onyxia/app-commands/palette"` (experimental). Render `<CommandPalette shortcut="mod+k" commands={[{ value: "settings", label: "Open settings", run: openSettings }]} />`. To build the list from registered commands, set `palette: true` on each intended command and pass `commands={useAppCommandPalette()}` using the hook from `onyxia/app-commands/palette`. Commands requiring input without defaults are omitted. Compact palettes support pull-down dismissal. Compose `CommandPalette.Root`, `.Content`, `.Input`, `.List`, and `.Item` for custom layouts. Read selection through `useCommandPaletteContext()`. Pass `shortcuts` and `onShortcutsChange` for the default editor or call `useShortcutEditor()` under the root to wire your own controls, such as `<button type="button" disabled={!editor.canSave} onClick={editor.save}>Save</button>`. Style parts directly, or bind `onyxiaCommandPalette` with `createSlotControl` for Panda slot styles. See the [command palette guide](../../src/app-commands/palette/README.md).

For structured search filters, use the experimental `onyxia/power-search` module. Render `<PowerSearch config={catalog} filters={filters} onChange={setFilters} />` and execute the search using the emitted fields, operators, and operands. For app-owned markup, call `usePowerSearch({ config: catalog, filters, onChange: setFilters })` from the same module. See the [power search guide](../../src/power-search/README.md).

### Set defaults for rounded Onyxia controls

Import `PolishProvider` from `onyxia/polish` and `SmoothCorners` from `onyxia/smooth-corners`. Pass `corners={SmoothCorners}` or create a renderer once with `const corners = SmoothCorners.configure({ smoothing: 0.6 })` and pass `corners={corners}`. Nested providers inherit the setting. Pass `corners={false}` to opt out. Surface smoothing requires a renderer in scope. See [corner defaults](../../src/polish/README.md#set-corner-defaults).

### Shape a surface with SmoothCorners

Use `SmoothCorners` for a card, panel, or other surface whose outline should follow its measured size on web and native. Set uniform corners with `{ radius: 24, smoothing: 0.6 }` or set individual corners with `{ topLeft: 24, topRight: 24, bottomRight: 8, bottomLeft: 8 }`.

Pass `borders` for strokes and `shadows` for inner or outer shadows that follow the same outline.

```tsx
import { SmoothCorners } from 'onyxia/smooth-corners'

export function SettingsCard() {
  return (
    <SmoothCorners
      corners={{ radius: 24, smoothing: 0.6 }}
      borders={{ inner: { width: 1, color: '#818cf8' } }}
      shadows={{
        outer: { color: '#334155', offsetY: 4, blur: 6, opacity: 0.2 },
      }}
      style={{ backgroundColor: 'light-dark(white, #24262b)', padding: 16 }}
    >
      <h2>Settings</h2>
    </SmoothCorners>
  )
}
```

### Delay a reveal with BlockingImage

With React 19 on a One client, `BlockingImage` waits for One to load its `src`. Put the content that should appear together in the same `<Suspense>` boundary and use an Error Boundary to handle a failed image load. Loads are cached by source for the app's lifetime. On server render and on hosts without One's `getImageSize`, the component renders a regular image. Use a client-rendered route or mount the boundary on the client when the fallback must gate the first reveal.

```tsx
import { BlockingImage } from 'onyxia/suspense'
import { Suspense } from 'react'

export function AlbumCard({ cover, title }: { cover: string; title: string }) {
  return (
    <Suspense fallback={<p>Loading album…</p>}>
      <BlockingImage src={cover} alt="" width={160} height={160} />
      <h2>{title}</h2>
    </Suspense>
  )
}
```

## Organize state and workflows

### Share reactive state with Valtio

Run `bun add valtio@^2.3.2` if you use this module. Keep the mutable `proxy` inside a factory and expose updates as named methods. `readonly` gives callers a TypeScript read-only view of the same live proxy. In React, `useSnapshot(counter$)` subscribes to the fields the component reads. Outside React, use `snapshot(counter$)` for a point-in-time read or `subscribe(counter$, listener)` to observe changes and get a cleanup function.

```tsx
import { proxy, readonly, useSnapshot } from 'onyxia/valtio'

export function createCounter() {
  const state$ = proxy({
    count: 0,
    increment() {
      state$.count += 1
    },
  })
  return readonly(state$)
}

export function Counter({
  counter$,
}: {
  counter$: ReturnType<typeof createCounter>
}) {
  const counter = useSnapshot(counter$)
  return <button onClick={counter.increment}>{counter.count}</button>
}
```

- Use `createProjection(source)` to expose existing vanilla state through Valtio. Implement `getSnapshot()`, `subscribe(listener)`, and `write(change)` on the source. Read with `useSnapshot(projection.state$)`, forward changes with `projection.write(change)`, and call `projection.dispose()` when the source connection ends. See the [projection examples](../../src/valtio/README.md#project-vanilla-state).
- Compose containers by nesting live proxies, for example `proxy({ counter: counter$ })`. Use `ref(value)` for an opaque value that should stay outside the parent's reactive and lifecycle traversal.
- Use `onMount(state$, () => unsubscribe)` for a shared resource that starts when the first mounted `useSnapshot` consumer observes the container and cleans up after the last one leaves.
- For a virtualized list, pair `usePinnedProxy(store, id, initializer)` with a `PinnedProxyScope` using the same context from `createPinnedProxyStore()`. Keep IDs in `retainIds` while their state should survive unmounting. Removing an ID prunes its stored proxy after commit. Outside a scope, each mounted hook owns its own copy.

### Manage a form draft with Valtio

Use experimental `onyxia/valtio/form` for app-owned draft values, validation and submission state. Create a controller per editing session. Touching a field during restoration preserves the saved value until an edit or clear. Use the same storage adapter and key when reopening a persisted draft. Await `draft.flush()` before leaving or `draft.clear()` after submission. Both can reject. Dispose the subscription after success.

```ts
import { createForm } from 'onyxia/valtio/form'

const form = createForm({ initialValues: { name: '' } })
form.values.name = 'Ada'
await form.validate()
```

## Maintain reproducible app states and the gallery

Make [scenarios and Gallery recipes](../../devtools/docs/gallery.md#how-commands-scenarios-and-gallery-fit-together) part of feature work. Update them alongside the implementation without waiting for a separate request.

1. Look for related fixtures, scenarios, tests and recipes before adding new ones. Follow the real navigation and controls whenever they can reach the state reliably.
2. When data or timing is hard to reproduce, define shared fixtures against the real API types and substitute responses at typed boundaries. Cover meaningful loading, empty, error and recovery states. Preserve hard-to-reproduce bugs as regression scenarios when useful. Reuse the same definitions in interactive development, tests and captures. Keep fixture-specific rendering branches out of production components.
3. Add representative screenshot recipes for substantial screens. Use video when the interaction or animation matters. Update affected entries when navigation, accessible names or expected results change. Skip redundant combinations and avoid adding infrastructure for minor edits.
4. Run `onyxia-gallery list <id> --platform <platform> --appearance <appearance> --json`. Read the recipe and exact output path. Listing validates metadata only. Exercise the flow in the development app with an isolated session. Activate registered scenarios via `scenarios.run.<id>` before navigating, invoke any setup command, wait for readiness and follow each step. Clear the scenario even on failure.
5. Agents own capture. Follow the [capture workflow](../../devtools/docs/gallery.md#agent-capture-workflow) and the user's permissions for capture and inspection. Start video after readiness or take the screenshot after the final step. Save a PNG or MP4 to `output` using target platform tools. Preserve the last good media on failure. Confirm discovery with `list`. Use `onyxia-gallery serve` with matching flags and explicitly open **Window → Gallery** to browse when requested. Use **Search captures** to match recipe IDs, titles, paths, status, media kind, platform or appearance within a group. In the search field, press Down to focus the first match or Enter to open it. Missing captures show the expected output path.

For example, model a failed checkout as a scenario that exhausts automatic retries, then succeeds on the next attempt. Use one screenshot recipe for the error and a video recipe that presses the real retry button and waits for confirmation. A test can replay the same scenario and assert that the order appears exactly once.

DevTools itself uses a [scenario and Gallery journey](../../devtools/docs/gallery.md#review-devtools-in-gallery) to exercise the Actions panel. From `devtools/`, run `bun run gallery:capture` to regenerate its web captures and `bun run gallery:serve --appearance dark` to review them. Select **Capture details** for a capture’s recipe, source and output path. Use **Fit width** to read tall screenshots and the arrows to compare adjacent captures at the same width.

For four or more groups, use **All captures** to choose a group in the Gallery grid. Search across capture details with several words. For example, `cart dark screenshot` matches the Cart group, dark appearance and screenshot media kind. Search for `video unavailable` to find clips that failed to load. Choose **Retry** after restoring the file.

### Give each flow one owner

Keep synthetic responses in a feature-local fixture module and export each recipe once from a sibling `*.gallery.ts`. Discovery reads these files directly. Avoid re-exporting the same shots from a central index. Keep both modules outside the production import graph. A simple screen only needs a route and a readiness check.

```ts
import { gallery } from 'onyxia/gallery'

export default gallery('home', {
  welcome: { kind: 'shot', title: 'Welcome', open: '/', ready: { text: 'Welcome' } },
})
```

For a flow with several observable states, use [journey and runGallery](../../src/gallery/README.md#share-a-journey-across-shots). The [appeal recipes](../../sandbox/src/membership/outcomes.gallery.ts) and [One test](../../sandbox/tests/appeal.one.test.ts) show how to share the path to a receipt and a failed submission.

- Keep group and checkpoint keys stable when editing titles. Each checkpoint adds just the steps since the previous one. End on an observable result that distinguishes this state from the previous one.
- Start a separate journey when the initial data, group or branch changes. Share repeated actions as `GalleryStep[]` and spread them into the branches. Batch only one cumulative journey per session and isolate concurrent scenarios in separate realms.
- Name the journeys tests need and default-export the combined shots for discovery. Have tests replay the same actions and independently assert product behavior, such as whether the draft survived a failed submission.
- Prefer stable test IDs for changing labels. Use `{ fill: { testId: 'appeal-explanation' }, input: 'explanation' }` and resolve the key to synthetic fixture data privately in the driver. Fail on unknown keys. Keep exact business copy assertions in tests.

When a background screen repeats the expected text, scope the result to one named dialog or region. For example, use `{ wait: { text: 'Morning news', within: { dialog: 'Feed preview' } } }`. The same `within` works on buttons. Follow the [matching rules](../../devtools/docs/gallery.md#resolve-gallery-targets) and report ambiguity without widening the search. In One tests, use the [reference resolver](../../src/gallery/README.md#resolve-one-test-targets-without-losing-scope) for every target, including readiness and waits. It rejects `within` and the older `region` hint before global lookup. Keep unique IDs until the driver can verify containment.

When a sheet covers an already visible action, wait for its own ID to appear, dismiss it, then use [`{ waitForAbsence: { testId: 'settings-sheet' } }`](../../src/gallery/README.md#wait-for-a-sheet-to-close) before the next tap. The driver must wait for zero visible matches or reject on timeout. Missing or ambiguous scope never counts as absence.

### Reproduce app conditions

Use typed boundaries for asynchronous operations that need sample responses. Keep scenarios and command registration in a development entry. Pass a definition or its ID to Gallery. Use the ID when importing the definition would load platform services. Wrap a flat async adapter once and share that instance with setup. Partial object mocks and individual mocks compose in order per method. Unhandled calls reject. Compose setup with ordinary functions and put app-wide cache or session isolation in `configureScenarios`. Use `pending`, `delay` and `sequence` for common timing and retry cases. Use [productionScenarios()](../../src/scenarios/bun/README.md) in shipping Bun builds. For One static exports, run `NODE_ENV=production one export --outdir dist/static` so the plugin strips the runtime and rejects development imports. The catalog retains only the ID. Register the scenario in the target app. Keep external traffic and storage isolated separately.

```ts
import { activateScenario, boundary, defineScenario, registerScenarios } from 'onyxia/scenarios'
import { registerScenarioCommands } from 'onyxia/scenarios/app-commands'

const account = boundary('account', { async getCount() { return Number(await (await fetch('/api/count')).text()) } })
const empty = defineScenario({ id: 'empty', setup({ mock }) { mock(account, { getCount: 0 }) } })
const catalog = registerScenarios([empty])
const controls = registerScenarioCommands()
try {
  await activateScenario(empty)
  console.log(await account.getCount())
} finally {
  controls.dispose()
  await catalog.disposeAndClearOwned()
}
```

For [route cleanup](../../src/scenarios/README.md#release-a-routes-own-scenario), `disposeAndClearOwned()` unregisters the choices and releases only a session using one of the same definition objects. Handle rejection in React cleanup with `void catalog.disposeAndClearOwned().catch(error => console.error(error))`. Use `dispose()` alone to leave the session running.

## Add local app controls

Look for repeated workflows that would benefit from an app command and values worth tuning live. For example, use a development-only command to open checkout and `useTweak(250)` to tune a transition delay.

### Invoke named actions and broadcast effects

Use `registerAppCommand` when a module owns an operation. Give it a stable ID, describe its effects, and declare schemas for input and result fields that callers depend on. `listAppCommands()` exposes contracts and availability. When `availability.ready` is true, dispatch can start with valid input. Check `availability.route` in that branch to see whether dispatch must navigate first. Otherwise show `availability.reason`. `runAppCommand` validates input and output and returns a status with a result or error.

```ts
import { registerAppCommand, runAppCommand } from 'onyxia/app-commands'

let count = 3
const registration = registerAppCommand({
  id: 'counter.reset',
  title: 'Reset counter',
  description: 'Set the current count back to zero.',
  effects: { summary: 'Updates the current count', appState: true },
  result: { fields: { count: { type: 'integer' } } },
  run() {
    count = 0
    return { count }
  },
})

try {
  const outcome = await runAppCommand('counter.reset')
  if (outcome.status === 'succeeded') console.log(outcome.result) // { count: 0 }
} finally {
  registration.dispose()
}
```

- Use `useAppCommand(spec)` when a mounted component owns the whole operation. Use `defineAppCommand(declaration)` with `useAppCommandHandler(action, handler)` when the contract should be discoverable independently of that component. The newest attached handler runs. Give a screen-owned action a `route` and install `setAppCommandNavigator(navigator)` when dispatch should open its owning screen.
- Use `defineEffect(declaration)` with `useEffectHandler(effect, handler)` to notify every attached handler. Invoke it with `runAppCommand(effect)` and inspect `outcome.handlers` for individual outcomes.
- Add `productionAppCommands()` from `onyxia/app-commands/bun` to `bun.plugins` in `one.config.ts` to strip static descriptive metadata from production bundles. See the [Bun plugin guide](../../src/app-commands/bun/README.md).
- Dispatch is in-process and actions run serially by default. Await the work a handler owns and honor `context.signal` for cancellation. Gate development-only registrations in the app and call `registration.dispose()` when a module-owned registration ends, including on hot reload.

### Tune values without editing source

Use `useTweak` for a number, string, or boolean you want to tune while the app runs. Create a store for the preview and put a `TweakProvider` around the components it should affect. Group and name a tweak when mounted instances should share the same override.

```tsx
import { createTweakStore, TweakProvider, useTweak } from 'onyxia/tweaks'

const tweaks = createTweakStore()

function Card() {
  const padding = useTweak(12, {
    group: 'Card',
    name: 'Padding',
    input: { type: 'number', min: 0, max: 32 },
  })
  return <section style={{ padding }}>Preview</section>
}

export function CardPreview({ dev }: { dev: boolean }) {
  return (
    <TweakProvider store={dev ? tweaks : null}>
      <Card />
    </TweakProvider>
  )
}

export function previewPadding(value: number) {
  const entry = tweaks.entries().find((entry) => entry.name === 'Padding')
  return entry ? tweaks.set(entry.id, value) : false
}
```

Apps built with `devtoolsPlugin({ instrumentation: ['@onyxia-js/devtools/workspace'] })` automatically use tweak defaults in production. See the [workspace setup](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/workspace/README.md). Without DevTools, register `productionTweaks()` from [`onyxia/tweaks/bun`](../../src/tweaks/bun/README.md).

A local editor can use `tweaks.subscribe(listener)` to track mounted entries and `tweaks.revert(id)` to reset an override. Without an active provider, `useTweak(12)` returns `12`. The store keeps edits in memory. Saving changes to source files or exposing the store remotely requires separate tooling.

### Explore the DevTools preview

For an interactive design proposal, follow the [browser mockup guide](../../devtools/README.md#review-a-mockup-in-a-browser). Enable `@onyxia-js/devtools/preview`, put uppercase named variants in a Git-ignored `temp/mockups/Checkout.preview.tsx` outside routes, and import real views. Use `previews: { mocks: { './app/checkout': './mocks/checkout.ts' } }` in the plugin to replace a singleton in preview builds. Check imports for unmocked side effects. Each iframe has fresh module state but shares origin storage and cookies. When ready, open the draft for the reviewer with `bun run onyxia-preview open temp/mockups/Checkout.preview.tsx` from the app root. Append `--export Inline` for one variant. Report the returned URL and simulated operations. Edits refresh in place. Run `bun run onyxia-preview stop` when review is finished.

For background verification in this repository, run `bun run check` and `bun run test` from `devtools/` after building Onyxia. The tests use headless One and Chromium. To repeat the live browser checks after a build, run `bun run test:paired`. Its isolated relay stays hidden from desktop viewers. The separate `bun run test:macos` suite opens windows and can take focus.

For an interactive comparison of [Meter examples](../../sandbox/components/Meter.preview.tsx) on macOS, run `bun run devtools:preview` at the repository root. Search by source path, export name or a combination of words. In Search, press Down to focus the first match or Enter to open it. In the component list, Up, Down, Home and End move focus without switching examples. Use **Fit width** to let oversized examples reflow. Toggle it off to restore the requested width without resetting edits.

Use [tweaks](../../src/tweaks/README.md) to tune color, XY position, easing and spring parameters independently on each card. **Clear logs** removes messages for one example and keeps its edits. **Reset** remounts one example and **Reset all** restarts the comparison. Select a single example to run window-wide app commands.

In a consuming One app, include `'@onyxia-js/devtools/preview'` in the plugin’s `modules` and export named components from `*.preview.tsx` outside the routes directory. Run `bun run onyxia-preview --test tests/window.one.test.ts --target web` to exercise the generated project with a [One test](../../devtools/scripts/preview-tests/window.ts) in headless Chromium. Test mode blocks source editor launches. Switching to `--target macos` builds a temporary native app and opens a window. Use `bun run onyxia-preview` for the interactive macOS window. See the [component preview guide](../../devtools/README.md#component-previews-on-macos).

### Inspect a connected app

Use [`@onyxia-js/devtools/bridge`](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md) to connect the app to the relay. Configure the workspace with `devtoolsPlugin({ modules: ['@onyxia-js/devtools/workspace', '@onyxia-js/devtools/styles'] })` in One's `bun.plugins`. For interactive pairing, run `bun run sandbox` in `devtools/`. Wait for **Relay connected** below the counter. Change **Step** in the viewer, then choose **Run increment** in the sandbox to check the result.

The desktop viewer opens a single app automatically. Choose from the list when several apps connect. Switch apps in **Sessions** or use the header menu to stay on the current panel. Type the first letter of a visible session label to cycle through matches and press Enter to switch.

Press **⌘F** or **Ctrl+F** from the project header, tab rail or panel to focus the active filter. Combine words from the group and item name in **Tweaks** and **Actions**, from the time, level and message in **Logs**, or from a property and its value in **Styles**.

- **Actions** — A play icon runs a command immediately. A wrench opens a form. Fill in the labeled fields and review defaults before choosing **Run action**. Use **Add item** for lists and **Add property** for open-ended objects. **Back to actions** keeps drafts until success, discard, unmount, a field definition change or a session change. Editing arguments hides the last outcome. Reopen it from **Results** and use **Copy result** for returned data or an error message.
- **Tweaks** — Open a color swatch for hue in degrees and opacity in percent. Press Enter to apply a text or number edit. Filtering preserves drafts while the control stays mounted. Press Escape to discard typing. Before the first override you can also choose **Discard**.
- **Logs** — Enable capture with `connectDevtoolsBridge({ ...options, captureConsole: true })`. Tab enters the list once. Select a row and Shift-click another or use Shift with Up and Down to select a range. Escape clears the selection. With a row focused, press **⌘A** then **⌘C** to copy all visible records. Choose **Show in context** or double-click a match to see the surrounding history. **Clear filter** keeps the records and **Clear logs** removes them.
- **Styles** — With the [web inspector](../../devtools/src/bridge/web/README.md) enabled, choose **Pick element** and hover to check the name or selector and dimensions before clicking. Press Escape in Styles or the browser to cancel picking and keep the current selection. Choose **Clear selection** to return to the previous CSS call search. Expand **Classes** on a Panda CSS call to copy its full list of generated names. Calls that exceed the available snapshot space are skipped.

For a One web route with sample sessions, export the workspace preview. **Save in preview** keeps edits in the selected sample session until reload. If a spacing or radius value is invalid, saving reveals the field for correction. Open **Accent color** in Tweaks to try the same color and opacity controls as the live viewer. In **Styles**, finish a new property with **Add** or **Update**, or press Escape to discard it before saving.

```tsx
export { DevtoolsPreview as default } from '@onyxia-js/devtools/ui'
```

For a numeric slider in DevTools, register both bounds with `useTweak(12, { name: 'Radius', input: { type: 'number', min: 0, max: 32, step: 1 } })`. Hex color defaults open a color picker that expands inline on desktop. Boolean defaults render as switches. See the [workspace guide](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/workspace/README.md).

Use [`XYPad`](../../src/controls/README.md#xy-pad) in app UI with `xAxis`, `yAxis`, and a value shaped like `{ x: 0, y: 0 }`. In DevTools, register the same point with `useTweak({ x: 0, y: 0 }, { name: 'Offset', input: { type: 'xy', xAxis, yAxis } })` to edit and reset both coordinates together.

Use [`EasingEditor`](../../src/controls/README.md#easing-editor) to tune a cubic Bézier and replay the motion. Register `useTweak([0.25, 0.1, 0.25, 1], { name: 'Fade easing', input: { type: 'easing' } })` to edit the same curve in DevTools. Apply the result with `formatCubicBezier` from `onyxia/controls`.

Both motion editors accept `renderReplay(label, replay)`. Use the label as the accessible button name and pass `replay` to its click handler.

Use [`SpringEditor`](../../src/controls/README.md#spring-editor) to tune stiffness and damping with a response plot and replay. Register `useTweak({ stiffness: 170, damping: 18 }, { name: 'Card spring' })` to tune and reset the pair in DevTools. Pass the pair to One’s `Values.spring(target, { ...spring, mass: 1 })` for app motion.

For the experimental [web element inspector](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/web/README.md), pass `inspector: createWebDevtoolsInspector()` from `@onyxia-js/devtools/bridge/web` to the bridge in the browser. Open **Styles → Pick element** to see computed styles. Registered tweaks and props appear above the styles when available. Use `useDevtoolsElement` from the same subpath to register its display name, props, and tweak IDs.

In a connected development app, the experimental [Styles module](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/styles/README.md) registers Panda CSS call capture through `devtoolsPlugin`. Render a component that calls `css({ padding: "4" })` from the app's `styled-system/css` and open **Styles** in DevTools.

```ts
// one.config.ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins:
      process.env.NODE_ENV === 'development'
        ? [devtoolsPlugin({ instrumentation: ['@onyxia-js/devtools/styles'] })]
        : [],
  },
}
```

### Generative UI (experimental)

Import `commandTool` from `onyxia/app-commands/ai-sdk` and pass `tools: { readClock: commandTool('clock.read') }` to the AI SDK after registering that command in the same process. SDK approval defaults to on. Rebuild tools when registrations change.

Import `onyxiaCatalog` from `onyxia/json-render/catalog` for `onyxiaCatalog.prompt()` and `onyxiaCatalog.validate(spec)`. In the One app, import `onyxiaRegistry` from `onyxia/json-render` and pass it to both JSONUIProvider and Renderer from `@json-render/react`. The registry includes Stack, Chart, Switch and DataGrid.

For [styled views](../../src/json-render/README.md#style-the-built-in-views), use `createOnyxiaRegistry({ classNames: { Stack: styles.stack }, variants })` from `onyxia/json-render` and `createOnyxiaCatalog(variants)` from `onyxia/json-render/catalog`. Set `variants = { Stack: { card: styles.card } }` to let the model select `card`. CSS Modules and Panda recipes both supply class strings.

## Launch macOS apps in the background

When launching a macOS app, keep it in the background by default. For a built `.app` bundle, use its absolute path.

```sh
/usr/bin/open -g -a "/absolute/path/to/MyApp.app"
```

Add `-j` to start the app hidden, as in `/usr/bin/open -g -j -a "/absolute/path/to/MyApp.app"`. The app can still take focus if it explicitly activates itself after launch.

`one dev --target macos` starts the executable directly. Background launching with live reload would require a dedicated option in `one dev`.

## Find working examples

In an app, use `one check` to validate its imports, JSX, and types. In this repository, run `bun install` and `bun run build` at the root, then `cd sandbox`, `bun install`, and `bun run dev` to try the examples against the local package.

- [`/devtools-preview`](../../sandbox/routes/devtools-preview+spa.tsx) renders the standalone DevTools preview.
- [`/devtools-api`](https://github.com/onyxia-js/onyxia/blob/main/devtools/sandbox/routes/devtools-api+spa.tsx) combines an editable step size with a component-owned increment action.
- [`/smooth-corners`](../../sandbox/routes/smooth-corners.tsx) demonstrates a surface that resizes with its content.
- [`/richtext`](../../sandbox/routes/richtext.tsx) demonstrates app-owned formatting controls, link editing, history, and read-only mode.
- [`/sortable-list`](../../sandbox/routes/sortable-list+spa.tsx) demonstrates touch reordering, edge auto-scroll, and move buttons.
- [`/sortable-windowed`](../../sandbox/routes/sortable-windowed+spa.tsx) demonstrates reordering across a 1,000-row windowed list.
- [`/blocking-image`](../../sandbox/routes/blocking-image.tsx) demonstrates an image reveal and a failure state.
- [`/valtio-form`](../../sandbox/routes/valtio-form+spa.tsx) demonstrates validation and saving with a shared text control.

## Attach files

With the preview `onyxia/files` module, release every successful selection after use. `await releaseAll(files)` waits for the entire batch and reports any failures together. Use `isFileError(error)` to handle failures such as `error.code === "E_ONYXIA_FILE_TOO_LARGE"`. Check `error.cause` on `E_ONYXIA_FILE_PICK_FAILED` for platform errors. Pass `pick({ signal })` if the owning screen can close before the picker returns. Use `pickMedia({ mediaTypes: "images", signal })` for photos picked through One, and use `file.media?.width` and `file.media?.height` for preview dimensions. In React, `import { useAttachmentPicker } from "onyxia/files/react"` and call `open({ signal, ...options })` from the user event if the enclosing operation can be cancelled. Or render `<FileInput value={files} onChange={replaceFiles} acceptDrop />` and release removed attachments in the caller. Use `multiple selectionMode="append"` to accumulate files with combined limits and remove each file individually. A change to the controlled selection or the `pick={customPicker}` callback discards a pending pick. Enable `acceptPaste` to accept file pastes within the browser field. Browser folder drops report the `directory-not-allowed` status when directory metadata is available. With `pick={customPicker}`, the field checks the returned attachments against the same selection rules and handles `AbortError` after cancellation. Pass `messages={{ clearSelection: "Clear attachments" }}` to customize labels and feedback. Set `allowedExtensions: ["pdf"]` to check filename suffixes after intake. Use `readPrefix(file, { maxBytes })` to inspect a file signature or `readRange(file, offset, { maxBytes, signal })` to read the next part of a resumable upload. Browser blobs use byte ranges where supported, and Linux uses a bounded file slice. Use `readBlob(file, { maxBytes })` for multipart uploads, `readText(file, { maxBytes })` for UTF-8, `readText(file, { maxBytes, encoding: "windows-1252" })` for legacy text, or `readChunks(file, options, consume)` to process larger files incrementally. Use `openAttachmentStream(file, { maxBytes, signal })` for a consumer that accepts a byte stream. Pass `onProgress({ bytesRead, reportedSize })` in the read options to show progress. Use `borrowAttachment(file)` for a separate reader and release the returned reference when it finishes. For previews and APIs that require a URI, use `borrowAttachmentUri(file)` and release the borrow when the consumer finishes. For React previews, `useAttachmentUri(file)` manages the borrow until the attachment changes or the component unmounts. Use `saveAs(name, bytes, { signal, mimeType })` to confirm a write on Android, iOS, macOS, Linux desktops with Zenity on `PATH`, or browsers with a save picker. Pass `extension: ".tar.gz"` with `mimeType: "application/gzip"` for a compound browser picker filter. On macOS the signal also requests dismissal of an open save panel. On Linux, replacing a regular file preserves its access permissions, and the writer rejects detected destination changes before committing. Inspect `error.cause` on `E_ONYXIA_FILE_SAVE_FAILED` for picker or writer errors. Use `saveAttachmentAs(file, { maxBytes, signal })` to export from an attachment in bounded chunks with a borrow that lasts through the save, `saveStreamAs(name, source, { maxBytes, signal })` to export generated streams, or `downloadAttachment(file)` to hand a selection to the browser. Both attachment export methods replace path separators in the default suggested name. Use `suggestFileName(displayName)` for generated-byte exports. Pass `destinationPicker` to use an app-provided staged writer, including on targets without a built-in save dialog. If writing and discarding both fail, inspect `AggregateError.errors`. Use `download(name, bytes)` for generated bytes. Use `getFileCapabilities()` after mount to show available actions, including attachment picking on Linux and generated intake via `capabilities.createAttachment`. For storage controls, `await probeFileCapabilities()` also checks browser storage access. On Linux, set `app.meta.onyxiaFilesNamespace` in `one.config.ts` when One has no installed app ID. Use `createAttachment(name, bytes, { mimeType })` for owned temporary attachments from app-generated bytes, or `createAttachmentFromStream(name, source, { maxBytes, signal })` for a byte stream. Use `openLocalAttachment(uri)` to read an app-owned native file URL with the attachment API. Apply selection limits to native batches with `attachLocalFiles(files, { maxFiles, maxTotalBytes, signal })`. Use `storeFile(name, bytes, { mimeType, signal })` to keep an independent copy in app-private documents. Check `error.cause` on `E_ONYXIA_FILE_STORE_FAILED` for writer errors. Pass the attachment to `storeAttachment(file, { maxBytes, signal })` to copy it in chunks. Use `storeStream(name, response.body, { maxBytes, signal })` for bytes supplied by a stream. Cancelling a stream branch from `source.tee()` leaves its sibling available. Save the complete record with `await saveRecord(result.file)` and use `openStoredFile(record, { signal })` to reopen it for bounded reads later. Its ID follows a move of the native app directory, including older records whose ID is embedded only in the stored URI. Use `listStoredFiles()` to compare storage IDs with the app’s records. Use `openStoredFile(entry)` to recover an unmatched copy by its inventory entry. The inventory skips copies held by an exclusive Web Lock. Call `removeStoredFile(record)` when the app removes the stored copy. On browsers with Web Locks, open references in other tabs also keep removal busy. On web, use `attachDroppedFiles(event.dataTransfer, limits)` for a drop or `attachFiles(input.files, limits)` for a file input to use the same read and release API.

```ts
import { pick, readBytes, release } from 'onyxia/files'

const result = await pick({
  maxFileBytes: 1024 * 1024,
  allowedMimeTypes: ['application/pdf'],
})
if (result.status === 'picked') {
  const [file] = result.attachments
  try {
    console.log(await readBytes(file, { maxBytes: 1024 * 1024 }))
  } finally {
    await release(file)
  }
}
```

For short sound effects, import `{ createSoundBank }` from `"onyxia/sounds"` (experimental). Load named clips with `await bank.load("tap", "https://example.com/tap.wav")`, call `bank.play("tap", { volume: 0.5 })` directly from a user gesture on web, and call `bank.dispose()` when done. For bundled audio, import the asset on native and use its `public/` URL on web; see the sounds guide for an example. Check `bank.capabilities()` for host support; Windows is unsupported.
