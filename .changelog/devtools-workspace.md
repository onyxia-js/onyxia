---
hype: 72
---

### Pick web elements and catch startup logs in DevTools

Switch apps in the desktop viewer’s session menu to stay in the same panel with the new app’s data. In **Styles**, select **Pick element** and hover over a web element to see its name or selector and dimensions before clicking. Long labels shorten to keep dimensions visible. Escape in Styles cancels the pick and keeps the previous selection. Open **Logs** to see console messages captured while the bridge connects. Search by time, level or message, then choose **Show in context** on a match to see nearby records. Shift-click or hold Shift and use Up and Down to extend a selection. Press Escape on a row to deselect it. **Clear filter** restores the log history. Editing arguments hides the last result. Newly mounted actions and tweaks no longer inherit results or pending replies from previous handlers. Single-line fields use compact spacing across the viewer, previews and Gallery. Gallery uses icons for playback, five-second jumps and mute, leaving more room for the seek bar. In Actions, filter by title, group or command ID. Look for the play icon to run a command and the wrench to configure its inputs. Changes to text, number, switch and menu defaults preserve your draft. Expand **Details** to copy the returned data. Selected tabs and preview entries use a tinted background. The desktop color picker expands inside the inspector so all fields stay reachable above the Gallery footer. It shows hue in degrees and opacity as a percentage. Live tweaks preserve drafts through filtering and rejected updates. Fractional steps now reach values at the configured bounds, such as 0.3 when stepping up from 0.2 by 0.1.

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

Copy the sandbox command from **Connect an app** and run it in `devtools/`. The sandbox shows the relay connection status, active step size and outcome of Increment. **Revert step** leaves other tweaks intact.

```sh
cd devtools
bun run sandbox
```

The [web preview](https://github.com/onyxia-js/onyxia/blob/main/devtools/README.md#preview-and-test) keeps sample edits separate. Change a tweak, switch apps in **Sessions**, then switch back to resume editing. In **Styles**, a new property draft stays with its element until you add or cancel it. From the tab rail, press **⌘F** or **Ctrl+F** to focus the filter in **Logs**, **Tweaks**, or **Styles**.

```sh
cd devtools
bun run web
```

Combine terms in Tweaks, Actions, Component Previews and Gallery. For example, `radius appearance` finds Corner radius in the sample Appearance group. Cmd+F and Ctrl+F focus search in Component Previews and the Gallery grid. Search for an export such as `LongLabel` or paste the source location from the preview footer. Component Previews show registered commands and start a fresh list of Panda CSS calls when you open a single example. Choose **Classes** to inspect generated names. Use **Reset** in the inspector to restart one example without losing edits in the others. **Fit width** starts enabled so oversized examples reflow in a narrow window. Toggle it off to restore your requested width without resetting the examples. Actions and component previews now show labeled fields for arguments, including nested groups, lists and switches. In **Counter → Interactive → Set starting value**, enter `0` in **start** and choose **Run action**. **Double starting value** immediately explains why it is unavailable. Set the starting value to `7` to enable it again. In the live and sample viewers, **Back to actions** keeps edits for each command. Reopen a draft to finish it or choose **Discard draft** to restore defaults. Custom menus let you select allowed values, tweak options, component props and easing presets with the pointer or keyboard.

```sh
bun run preview
```

Run a [component preview test](https://github.com/onyxia-js/onyxia/blob/main/devtools/scripts/preview-tests/window.ts) on macOS. DevTools builds a temporary app connected to the preview catalog. The test host blocks **Open source** from launching an editor. A failed reload now preserves your edits.

```sh
bun run onyxia-preview --test tests/window.one.test.ts --target macos
```

In [Gallery](https://github.com/onyxia-js/onyxia/blob/main/devtools/docs/gallery.md), combine search terms across groups, titles, recipe IDs, paths, statuses, media kinds, platforms and appearances. Try `cart dark screenshot`. **Reload** rechecks source timestamps so you can spot outdated captures while the server runs. Open screenshots fit the window. Choose **Fit width** to read a tall screenshot while keeping the toolbar in view. Use the arrow buttons on an open capture to browse the filtered results. Select **Capture details** for its source, variant and output path. Missing captures show the expected file path. If a listed screenshot fails to load, search for `unavailable`, open the capture and choose **Retry**. Recipe IDs distinguish captures with the same title. Open a video by its title above the playback controls. Clips start muted. Toggle **Mute** to hear the selected clip. Reloading a different project clears the previous selection and filters.

```sh
onyxia-gallery serve
```

From the repository’s `devtools/` directory, [review DevTools in its own Gallery](https://github.com/onyxia-js/onyxia/blob/main/devtools/docs/gallery.md#review-devtools-in-gallery). The inspector journey captures a failed export and a successful retry with the same settings.

```sh
bun run gallery:capture
bun run gallery:serve --appearance dark
```

See the [bridge guide](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md) for pairing and cleanup.

#### Limitations

Open the viewer before pairing to receive the latest 32 console entries captured during startup. Preview edits last until the page reloads.
