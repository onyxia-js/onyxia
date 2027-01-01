# Gallery

Open **Window → Gallery** or choose **Open Gallery** in desktop DevTools. This opens a separate native window. It reads saved media from a local catalog, independently of the current inspector session. The app can be closed while you browse.

## How commands, scenarios and Gallery fit together

| Responsibility | Owner | Feed retry example |
|---|---|---|
| Supply typed sample data | App fixtures | Stories matching the API contract |
| Control app behavior | [Scenarios](../../src/scenarios/README.md) | Fail the initial request and automatic retries, then return stories |
| Perform an action | [App commands](../../src/app-commands/README.md) | Open the feed preview |
| Describe the desired media | [Gallery recipe](../../src/gallery/README.md) | Wait for Try again, tap it and wait for the story |
| Operate the app and save media | Agent with platform tools | Record the interaction as an MP4 |
| Review and export | DevTools Gallery | Compare the error screenshot with the recovery video |

A command finishes. A scenario stays active in the development app until reset, replacement or clear. Register [scenario commands](../../src/scenarios/app-commands/README.md) there. The catalog includes the scenario ID and never activates it.

## List recipes and browse media

Run these commands in the app directory. Use trusted projects because discovery imports recipe modules. Default-export recipes from `gallery.ts`, `*.gallery.ts` or their JavaScript equivalents under `src`, `scripts` or `routes`. Keep imports free of side effects. Remove any folder re-export when renaming a file to `*.gallery.ts`. Duplicate IDs fail discovery.

Each [journey](../../src/gallery/README.md#share-a-journey-across-shots) entry contains the full replay from its route. Pass one journey at a time to `runGallery` for batch execution. For `fill`, resolve `input` against the feature’s synthetic fixtures and replace the contents of the field identified by test ID or exact accessible textbox name. Stop on unknown keys. Never put secrets in recipes, command arguments, logs, traces or media.

```sh
onyxia-gallery list --json
onyxia-gallery list news.retry --platform ios --appearance dark --json
onyxia-gallery serve --platform ios --appearance dark
```

Choose `web` (default), `ios`, `android`, `macos` or `linux`, with `light` (default) or `dark`. These select the artifact directory. The agent must set the actual device appearance. Use `--group news` to narrow either command. The project name comes from package.json.

One read-only server listens on 127.0.0.1:47831. Restart it after changing recipes or switching projects or variants. Use **Reload** after saving files. Choose a group and use **Search captures** to match a title, recipe ID, source or output path, status, media kind, platform or appearance. For example, type `missing` to find captures that still need media. If a listed screenshot fails to load, its badge changes to **unavailable**. Search for `unavailable` to find it, then clear the search and choose **Reload** after restoring the file. When titles repeat, check the recipe ID under the title. Choose **Back to gallery** or press Escape in a capture to return focus to its card with the same group and query. In **Search captures**, press Escape or click **Clear search** to clear the query and keep the group. If a catalog contains incomplete captures or duplicate recipe IDs, Gallery keeps the last valid catalog open. Restart the server and choose **Reload** to try again. If the server switches to a different project name, **Reload** opens that project’s full catalog and clears the previous search and selection.

Click a screenshot, a missing-file card or the heading above a video to see its source and output path. Video playback controls work directly in the grid. Each clip starts muted. Toggle **Mute** on a clip to hear its audio or silence it again. **Export** saves a copy. Stale means a project source file is newer than the media, a conservative hint that can include unrelated changes.

## Agent capture workflow

1. List the requested variant. Read the recipe, its source and any project-specific setup. Confirm permission to capture and inspect media. Use an isolated development session with sample credentials and storage. The catalog provides no network isolation.
2. Activate any scenario in the target app through `scenarios.run.<id>` in Actions or `scenarios.activate` with the ID. Verify success. Navigate to `open` in that session without reloading away its state. Invoke the optional `command`. If setup is missing or real writes are possible, stop and report the gap.
3. Wait for `ready` and settled layout. Use the platform's tools to start video now. Follow `play` in order, [resolving each target](#resolve-gallery-targets) and checking each outcome. Stop at the final result. For a shot, take the screenshot after the steps. Report ambiguous targets or failed interactions.
4. Save the completed PNG or MP4 at the exact `output` path, for example `artifacts/gallery/ios/dark/news.retry.mp4`. Create parent directories as needed. Keep the last good file on failure. Clear the scenario and release temporary resources even on failure.
5. List the same entry again to confirm file discovery. This checks file presence and freshness only. Report any unverified behavior or media quality separately.

## Resolve Gallery targets

The catalog validates recipe data. The capture agent performs these checks with the platform's tools for every `ready`, `tap`, `wait` and `waitForAbsence`. Stop on unsupported steps.

1. Start from the current screen on every attempt. For `within`, require exactly one visible container with the specified accessibility role (`dialog` or `region`) and accessible name. Search only its descendants. If the tool cannot verify role, name or containment, stop and report the unsupported scope. Never retry globally.
2. Match `button` by accessible button name, `text` by visible rendered text and `testId` by literal identifier. For names and text, trim and collapse whitespace and compare the complete string case-sensitively. Count one rendered occurrence once even if several wrappers expose it. Ignore hidden elements. A button's older `region` hint identifies the surrounding area by label or heading and cannot accompany `within`.
3. For `waitForAbsence`, require zero visible matches. Retry while any remain. A requested scope (including a button's `region`) must resolve uniquely on the same attempt. Missing or ambiguous scope, locator failures and unsupported searches cannot establish absence. To wait for a dialog itself to disappear, use its unscoped ID, for example `{ waitForAbsence: { testId: 'preview-dialog' } }`.
4. For other steps require exactly one visible match and, for a tap, an actionable target. While the UI settles, retry missing or multiple matches within the capture session's timeout. Never select by position. A wait is satisfied by the current state, even if it existed before the previous action.
5. On timeout, report the recipe ID, step, requested target, scope count and, if the scope resolved, descendant count. Distinguish missing, ambiguous and non-actionable matches. Include candidate roles and names where safe. Preserve the last good media.

### Check a retry capture

Use a fixture with “Morning news” on the dashboard and a “Feed preview” dialog showing a retry button. Run `{ wait: { text: 'Morning news', within: { dialog: 'Feed preview' } } }` after tapping retry.

| Fixture state | Expected outcome |
| --- | --- |
| Background title only, or hidden preview title | Keep waiting |
| Preview renders the title inside a nested link | Succeed with one descendant match |
| Two visible copies inside the dialog | Report ambiguous text if both persist |
| Two dialogs named “Feed preview” | Report ambiguous scope even if only one contains the title |
| Dialog disappears | Report missing scope if it stays absent |

Example timeout report for a failed retry:

```text
news.retry play[1].wait timed out
dialog "Feed preview" matched 1 container
text "Morning news" matched 0 descendants (1 outside the dialog)
```
