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

Run these commands in the app directory. Use trusted projects because discovery imports recipe modules. Default-export recipes from `gallery.ts` or `gallery.js` under `src`, `scripts` or `routes`. Keep imports free of side effects.

```sh
onyxia-gallery list --json
onyxia-gallery list news.retry --platform ios --appearance dark --json
onyxia-gallery serve --platform ios --appearance dark
```

Choose `web` (default), `ios`, `android`, `macos` or `linux`, with `light` (default) or `dark`. These select the artifact directory. The agent must set the actual device appearance. Use `--group news` to narrow either command. The project name comes from package.json.

One read-only server listens on 127.0.0.1:47831. Restart it after changing recipes or switching projects or variants. Use **Reload** after saving files. Select an entry for its source and output path. **Export** saves a copy. Stale means a project source file is newer than the media, a conservative hint that can include unrelated changes.

## Agent capture workflow

1. List the requested variant. Read the recipe, its source and any project-specific setup. Confirm permission to capture and inspect media. Use an isolated development session with sample credentials and storage. The catalog provides no network isolation.
2. Activate any scenario in the target app through `scenarios.run.<id>` in Actions or `scenarios.activate` with the ID. Verify success. Navigate to `open` in that session without reloading away its state. Invoke the optional `command`. If setup is missing or real writes are possible, stop and report the gap.
3. Wait for `ready` and settled layout. Use the platform's tools to start video now. Follow `play` in order, checking each target and outcome. Stop at the final result. For a shot, take the screenshot after the steps. Report ambiguous targets or failed interactions.
4. Save the completed PNG or MP4 at the exact `output` path, for example `artifacts/gallery/ios/dark/news.retry.mp4`. Create parent directories as needed. Keep the last good file on failure. Clear the scenario and release temporary resources even on failure.
5. List the same entry again to confirm file discovery. This checks file presence and freshness only. Report any unverified behavior or media quality separately.
