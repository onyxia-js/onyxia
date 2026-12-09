# One app

This app is built with One: React, HTML and CSS in one set of files that runs on the web and as a native app on iOS, macOS, Android and Linux.

Install dependencies and run `bun run build` from the repository root before running this sandbox. The sandbox imports the local Onyxia build through its package exports.

Use the standalone One CLI version pinned in `sandbox/package.json`. Installing the npm package with Bun does not install that binary. Run `one --version` to check it, or install the matching release with `curl -fsSL https://onestack.dev/install.sh | ONE_VERSION=3.2.2 sh`.

## Read the docs in this project

One's documentation is in `.one/docs/`. Start with `.one/docs/README.md`. `one mcp` gives a coding agent the same docs with search, plus `one check` and `one verify`. One 3 is not One 2, Vite, Metro or React Native, so look an API up before you use it.

## Write HTML and CSS

- Build screens from HTML elements (`main`, `section`, `header`, `nav`, `button`, `input`, `ul`, `a`, `img`). Style them with camelCase inline styles typed as `One.CSSProperties`, with CSS Modules (`*.module.css`), or with `style()` classes from `one`. CSS variables and `light-dark()` work on every platform.
- Never import React Native components (`View`, `Text`, `Pressable`, `ScrollView`, `FlatList`, `StyleSheet`).
- Prefer shared `.ts` and `.tsx` implementations and use One's cross-platform APIs when they cover the behavior. Use `.<platform>.ts` or `.<platform>.tsx` only for the implementation that must differ because One has no shared way to support it. Keep callers and shared UI in ordinary files and import platform implementations without the platform suffix.
- Pad the top and bottom of a screen with `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`, or use `SafeArea.View` from `one/ui`.
- Keep `tsconfig.json` on One's app preset. It is what flags browser-only code in shared files.

## Use one/ui and One

- Import controls such as `import { Dialog } from 'one/ui'` and use `<Dialog.Root presentation="adaptive">`. See `.one/docs/app-model.md` for the catalog.
- `One.*` holds device services: haptics, notifications, purchases, passkeys, storage, the clipboard, speech and more.
- For data, a route's `loader` export and `+api.ts` routes work with any backend, and `one/data` gives typed SQLite schemas and migrations. See `.one/docs/data.md`.
- Drive continuous motion with `useValue` from `one/values` and the `motion` prop, and drags with `useGesture` from `one/gestures`. Neither re-renders React.
- Move heavy work off the UI thread by starting a top-level `export async function` with `'use background'`.

## Choose when to use a state machine

Use an explicit state machine when the current mode determines which events are allowed and how they are handled. It pays off when those rules span handlers, timers, or async callbacks, especially when events may arrive out of order and an invalid transition matters.

- Use derived values for data you can compute from existing inputs. Use local state for independent values such as a toggle or selected tab.
- Use one named status for mutually exclusive modes such as `editing`, `saving`, and `saved`. A short async handler is usually enough when it owns the sequence and recovery is straightforward.
- Use a plain reducer when several events update related data. A reducer or transition table can also implement a state machine. Use `onyxia/robot` when declaring transitions by state makes the rules easier to review and test, and `onyxia/robot/react` to run that machine in a React component.
- Keep independent concerns separate. Keep IDs, counters, progress, and payloads in ordinary data or machine context unless they change which events the workflow accepts.

Write down the trickiest event sequence before choosing. For an upload, try start, cancel, restart, then completion of the old attempt. Only the current attempt may complete the upload. Robot's promise-based `invoke` discards results from an exited invocation. Aborting the underlying request requires a transport mechanism such as an abort signal. Test the sequence when event order matters.

## Check every change

1. `one check` reports JSX, CSS, import and type errors for every platform. Fix all of them before you run or build.
2. `one test` runs the `*.one.test.ts` files, written with `import { expect, open, test } from 'one/test'`. Use `one test --grep <pattern>` (or `-g`) to run cases whose names match a regular expression.
3. `one verify` builds the production web app, runs the tests, and audits every static page and one path per dynamic route in light and dark.

`one dev` runs the app with hot reload. `one build --target ios-simulator` builds a native app; the other targets are in `.one/docs/one-build.md`.

## Test a committed revision on the web

Run [agent-qa](https://github.com/aleclarson/agent-qa) from the repository root. The `web` target installs both lockfiles, builds Onyxia and the sandbox, and serves the production sandbox at the selected commit.

```sh
agent-qa targets
agent-qa up web --ref "$(git rev-parse HEAD)"
agent-qa run web -- curl --fail --silent --show-error --output /dev/null 'http://127.0.0.1:${port}/smooth-corners'
agent-qa stop web
```

If the default port is in use, set a local override in the root `.agent-qa.local.json`.

```json
{ "targets": { "web": { "settings": { "port": "4178" } } } }
```

## Test native builds

Prepare each native target explicitly. In agent-qa, `up all` selects targets with managed servers.

```sh
agent-qa up ios --ref "$(git rev-parse HEAD)"
agent-qa run ios -- ls sandbox/.one/qa
```

| Target | Build and test requirements |
| --- | --- |
| `ios` | Apple Silicon Mac and Xcode. Builds for the simulator. Use the existing simulator UDID with `one test --target ios --device`. |
| `macos` | Apple Silicon Mac and Xcode. The test runner needs Accessibility permission. |
| `android` | Requires a One release with Android build support. The pinned release reports that Android builds are unavailable on macOS. One documents a Linux x86_64 build host for ARM64 APKs. Use the existing ARM64 AVD with `one test --target android --device` and its ADB serial. |
| `linux` | Linux x86_64. Run tests in a Wayland session with GTK 4, libadwaita, and Vulkan. |

Windows QA needs a separate runner. One requires Windows x64 for `one build --target windows`, and agent-qa currently relies on Unix process and file locking APIs.

Pass the built app, APK, or launcher to One's native test runner from the QA checkout. Use a path relative to `sandbox` because the Bun script runs there.

```sh
# Set ONYXIA_IOS_DEVICE to the UDID of your existing simulator.
agent-qa run ios -- bun run --cwd sandbox test --target ios --device "$ONYXIA_IOS_DEVICE" --app .one/qa/ios-simulator/sandbox.app
```
