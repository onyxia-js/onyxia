# Gallery

Open **Window → Gallery** or choose **Open Gallery** in desktop DevTools. Opening the window is explicit. The catalog comes from the app directory where you start the runner, independently of the selected inspector session. A single runner listens on 127.0.0.1:47831. Close it when finished.

## How commands, scenarios and Gallery fit together

Suppose you want a screenshot of a feed that failed to load and a video showing how it recovers. **Use one scenario and two Gallery entries.** The app renders its usual feed, handles retries and decides when to show the error. Each entry starts fresh.

| Question | Where it belongs | Feed example |
| --- | --- | --- |
| What data exists? | App-owned fixtures | A source and three stories typed against the API contract |
| What happens when the app asks for data? | [Scenarios](../../src/scenarios/README.md) | Fail the initial request and its automatic retry, then return the stories |
| What can I ask the app to do? | [App commands](../../src/app-commands/README.md) | Open the feed by ID |
| What should the viewer see? | [Gallery recipes](../../src/gallery/README.md) | Capture the error, or record the user pressing **Try again** |
| Who runs the recipe and saves the media? | [DevTools Gallery runner](#run-from-the-app-directory) | Open an isolated browser session and save a PNG or MP4 |

For the screenshot, wait until **Try again** is visible. For the video, start recording at that same point, press the real button and wait for a story title. If retry breaks, the video recipe fails at the final wait. A test can reuse the scenario and assert the result without recording anything.

**A command finishes. A scenario stays active.** In a development build, [register the scenario commands](../../src/scenarios/app-commands/README.md) to get a searchable action for each registered scenario in DevTools **Actions**. Subsequent interactions use its sample responses until you reset, replace or clear it. Reset recreates the sample state. Clear restores the original operations.

**Where the runtime runs matters.** The web runner activates the recipe’s scenario ID in the CLI before navigation. An app-owned request adapter connects browser requests to those responses. Activating a scenario in the inspector affects the connected app. The runner starts its own session for each entry.

Start with a route and real interactions. Add a scenario when you need controlled data or timing. Scenarios only intercept operations wrapped with `boundary()`. Keep real credentials, persistent storage and other network access isolated separately.

## Describe a screen

Keep feature recipes outside the production import graph. The runner discovers default exports from `gallery.ts` and `gallery.js` under `src`, `scripts` and `routes`. Groups and keys form stable IDs. An exact text, test ID or button name must identify one visible target. Scope a button to a named region when necessary.

```ts
// scripts/reader/gallery.ts
import { gallery } from 'onyxia/gallery'

export default gallery('reader', {
  home: { kind: 'shot', title: 'Home', open: '/', ready: { text: 'News' } },
  preferences: {
    kind: 'video', title: 'Open preferences', open: '/', ready: { button: 'Settings' },
    play: [{ tap: { button: 'Settings' } }, { wait: { text: 'Appearance' } }],
  },
})
```

## Configure the isolated browser

Start a trusted local One development server. Set its loopback origin in the project root. Use Bun, an app dependency on playwright-core with WebSocket routing, installed Chrome and FFmpeg with libx264 for silent MP4 recording.

```ts
// gallery.config.ts
export default {
  project: 'Reader',
  origin: 'http://127.0.0.1:47832',
  environment(fixture?: string) {
    return {
      respond(request: Request) {
        if (new URL(request.url()).pathname === '/api/news') {
          return { json: fixture === 'empty' ? [] : [{ title: 'News' }] }
        }
      },
    }
  },
}
```

Each entry gets a fresh browser context and optional environment. A recipe's `fixture` selects its data. Use `prepare(page)` before navigation for clock or storage setup. Implement `command(page, id)` for custom actions, including any development-only app command bridge. Commands run after navigation or as a `{ command: 'openPreview' }` step. Throw on unknown commands. The driver waits for `ready` before the video starts. Use a final wait to assert the result.

Browser requests to other origins are blocked. Service workers and WebSockets are disabled. Local GETs outside `/api/` reach the development server. Other requests must be fulfilled by the environment using Playwright response options. Use a dedicated local server without external side effects, especially for loaders and non-API GET routes. The browser cannot sandbox server-side work.

## Share scenario data

Pass a definition directly as `scenario` on a recipe. The runner needs no separate registration. See the [complete example](../../src/gallery/README.md#select-a-scenario-before-navigation). Each entry activates its definition before environment setup and clears it after the browser closes. The runtime runs inside the CLI. Your request adapter calls its boundaries to supply data to the browser. Keep the same definitions in an app development entry for in-app controls.

## Run from the app directory

```sh
onyxia-gallery list --json
onyxia-gallery check reader.preferences
onyxia-gallery capture --group reader
onyxia-gallery capture --all --appearance dark
onyxia-gallery serve
```

Check replays interactions without saving media. Capture writes PNGs and silent MP4s under `artifacts/gallery/web/<appearance>`. Serve uses the selected appearance, light by default. Restart after changing source or configuration. Keep the service running to browse existing files even with the One app stopped. Regenerate a selection or refresh all with the app running. Failed captures retain the last successful file. Staleness uses source modification times across the project.

**Open in app** replays in a fresh interactive Chrome session. Close that window to release the runner. **Export** saves a copy. Native device recording is outside this web driver.
