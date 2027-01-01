# Onyxia

Onyxia is an optional package that builds on One's standard library. Onyxia itself is not a One app. Use `bun run format:check` and `bun run test` to check changes in this repository.

Run `bun run format` to apply Onyxia's source formatting and safe lint fixes. See [formatting and linting](CONTRIBUTING.md#formatting-and-linting).

Bun plugins are a normal part of Onyxia. Use them where they simplify the implementation or improve the developer experience.

One's documentation is available at `sandbox/.one/docs/`. Start with `sandbox/.one/docs/README.md`.

[Onyxia DevTools](devtools/README.md) is a Bun workspace published as `@onyxia-js/devtools`. Root tests build and test both packages. Use the root `.changelog/` for both.

When designing developer tools, app commands, fixtures, scenarios, or runtime inspection features, check the existing DevTools integrations before introducing new abstractions. DevTools discovers and invokes actions through `onyxia/app-commands` and supports live overrides through `onyxia/tweaks`. Start with `devtools/src/bridge/index.ts`.

Onyxia exposes public modules only through subpath imports such as `onyxia/<module>`. Add each public subpath explicitly to `package.json` under `exports`, with entries for its built JavaScript and type declarations. Keep the root export (`"."`) absent.

Every Onyxia module must live in its own `src/<module>/` folder. Each module folder must include a `README.md` with a usage guide followed by a generated API reference. Document public declarations and public members with TSDoc at their definitions. Omit TSDoc on re-exports. Run `bun run docs` when adding a module or changing its exports or TSDoc, and commit the regenerated README with the change.

Tag platform-specific public declarations with a space-separated TSDoc tag such as `@platform ios` or `@platform ios android`. The root README API index groups those declarations by supported platform set under headings such as “iOS only”.

Every module README must open with a short description paragraph directly after the title and status banner. Start with a sentence fragment describing the module’s core idea, then add a parenthesized, comma-separated list of its standout features in plain language. For example, write “Drag-to-reorder lists with app-owned rendering (windowed lists, drag previews, accessible reorder actions)”. The root README's module list uses this paragraph as the module summary. Run `bun run docs` after editing a description.

Give every public subpath an explicit API maturity status in `scripts/module-status.ts`, including nested exports such as `"./valtio/form": "preview"`. Choose `experimental` when an API may change substantially or be removed, `preview` when it is ready to try and can still break, and `stable` when breaking changes follow the package’s major-version policy. For `deprecated` modules, link to migration instructions in the usage guide.

Breaking changes and direct cutovers are normal for experimental modules at any package version and for all modules while Onyxia is in beta. Remove superseded exports when making a direct cutover, and update usage examples and release notes in the same change.

Run `bun run docs` after changing a status. It generates the banner directly below the module README title and updates the SVGs under `assets/module-status/`. Commit the regenerated files and make future banner edits in the status script.

Do not include installation instructions or generic dependency prerequisite notes in module READMEs. Keep configuration guidance and requirements that affect how a feature is used.

The build publishes module READMEs under `docs/` in the npm package. Name each file after its import subpath, preserving nested segments. For example, `onyxia/smooth-corners` maps to `docs/smooth-corners.md` and `onyxia/valtio/form` maps to `docs/valtio/form.md`. Edit the source READMEs in `src/`.

Give each step in a module README's usage guide a short heading that summarizes what the reader can do. Place it immediately above the instructions and example.

Prefix step headings with a decorative Tabler outline icon from `assets/readme-icons/`. Use empty alt text and put the heading text directly after the image reference so GitHub keeps the same heading anchor. Follow the relative path from the README, as in `### ![](../../assets/readme-icons/adjustments.svg)Enable live tweaks`. Reuse icons for similar actions. The vendored assets use Tabler Icons 3.57.0 with a 16 px height and trailing space in the SVG.

In each module README's usage guide, show how to use every capability where you first introduce it, including setup, configuration, and behaviors that require caller code. Put a short, accurate example in a fenced code block immediately after the paragraph that introduces the capability. Include the public import and any inputs needed to understand new snippets. Put JSX elements inside a small component function. Never declare JSX elements at module scope in example snippets. A single example can cover several capabilities when it exercises each one. A bare API name or signature does not count as a usage example.

For example, introduce press handling with `<Chart type="bar" data={[{ x: "Jan", y: 12 }]} width={280} height={180} onPress={({ y }) => console.log(y)} />` to show how a caller receives the selected value.

Before finishing a README change, check each capability introduced in prose, lists, and tables against the nearby examples. Keep examples in the usage guide above the generated API reference.

Keep the newcomer [Onyxia field guide](skills/onyxia-js/SKILL.md) current in the same change when public subpaths, API maturity, or user-facing setup and usage change. Update the affected module entries, links, and examples, such as an import from `onyxia/valtio/form`. Keep the full API reference in the module README.

## Module development

Use CSS Modules (`*.module.css`) whenever you need a stylesheet. Import the module’s class names in the component that uses them. Name local classes in camelCase without a module prefix and access them with dot notation, such as `styles.selectTrigger`.

- Continue developing each module until it covers the functionality, states, interactions, and integration points a real app needs. Treat a first slice or proof of concept as a milestone. Verify it against the target app workflows and document the remaining gaps you confirm.
- Make every UI element headless and customizable, with sensible defaults. Expose state and behavior independently of presentation so consumers can replace the rendering and styling while reusing the behavior.
- Expose reusable UI behavior through hooks first. Add component primitives when they coordinate DOM elements, accessibility, focus, or gestures. Leave ordinary HTML controls and layout to the app. For example, expose `save()` and `canSave` so apps can wire their own buttons. Use the same hooks in any default UI the module provides.
- Keep `onyxia/polish` focused on opt-in design decisions One leaves to the app. Before adding a primitive, identify what it contributes beyond semantic HTML, CSS, and One's built-in APIs. Preserve the host element's role, activation, and disabled behavior. Name enhancements for the feedback or coordination they add. When a built-in feature such as `--one-hit-slop` covers the need, show how to use it directly.
- Onyxia supports all One hosts. Use One primitives and React for shared control behavior. Fix component behavior in Onyxia and host behavior in One.
- Prefer shared implementations and One's cross-platform APIs. When behavior or imports differ substantially by host, isolate them in `.<platform>.ts` or `.<platform>.tsx` files and import the module without the platform suffix. Use `One.platform` for small runtime branches. Do not use `process.env.ONE_PLATFORM` in Onyxia code. When changing this boundary, verify that the built package resolves the intended platform implementation for consumers.
- Do not use a WebView as a workaround for native support on iOS, Android, Linux, or macOS unless the user explicitly requests that workaround. Fix missing native behavior at the appropriate layer and report any host gaps that remain.

## Runtime validation

- Use ArkType for Onyxia-owned runtime schemas. Define reusable schemas at module scope and call `schema.allows(value)` directly for type guards. Avoid forwarding functions such as `isCubicBezier(value)`. When an existing public guard must stay callable, export a direct alias to `schema.allows`.
- Use native Zod schemas in `onyxia/json-render/catalog`. json-render uses Zod schema metadata to generate prompts, and consumers can compose the prop schemas with methods such as `.extend()`.
- The package build runs `ark emit` after TypeScript compilation. Keep `@ark/aot` as a dev dependency and `arktype` as a runtime dependency because the emitted validators import `arktype/runtime`. Run `bun run test` to verify precompilation and validation behavior when changing schemas.

## Manage state in component hooks

Default to `onyxia/valtio` for headless hooks that manage multiple pieces of UI state. Use React state for a single independent value such as a toggle or selected tab. Derive values from existing inputs wherever possible. Keep continuous motion and gestures in One reactive values, and use refs for DOM resources and imperative bookkeeping.

- Return a stable controller with a live `state$` property exposed through `readonly(state)`. Reserve the `$` suffix for live proxies. Keep controller and component prop names plain.
- Reactive prop getters take the consuming component’s typed `Snapshot<T>` as their first argument and read rendering values from it. For example, call `select.getTriggerProps(state)` after `const state = useSnapshot(select.state$)`.
- Require a snapshot only when a prop getter reads reactive state during rendering. Omit the snapshot parameter when the getter depends only on its arguments and static configuration.
- Keep static bindings such as refs and stable event handlers on the controller. Actions close over private mutable state, work when passed directly as callbacks, and never require a snapshot.
- Subscribe where the state is rendered. Both built-in components and custom markup should use `useSnapshot` from `onyxia/valtio`, for example `const { playing } = useSnapshot(player.state$)`. Avoid component-specific subscription hooks such as `useVideoState`.
- Keep the controller hook free of broad subscriptions. Pass the controller to independently rendered children so each reads only the fields it needs. Ensure bindings that depend on reactive state track those reads in the consuming component.
- When introducing or migrating a controller, test that an unrelated state change skips the consumer and a relevant change updates it. For example, playback position alone should leave a play button unchanged.

## Choose when to use a state machine

Use an explicit state machine when the current mode determines which events are allowed and how they are handled. It pays off when those rules span handlers, timers, or async callbacks, especially when events may arrive out of order and an invalid transition matters.

- Use one named status for mutually exclusive modes such as `editing`, `saving`, and `saved`. A short async handler is usually enough when it owns the sequence and recovery is straightforward.
- Use a reducer or transition table to express related updates when that makes the rules clearer. Keep machine-owned state in the machine and avoid duplicating it in a proxy.
- Keep independent concerns separate. Keep IDs, counters, progress, and payloads in ordinary data or machine context unless they change which events the workflow accepts.

Write down the trickiest event sequence before choosing. For an upload, try start, cancel, restart, then completion of the old attempt. Only the current attempt may complete the upload. Discard results from an exited invocation. Aborting the underlying request requires a transport mechanism such as an abort signal. Test the sequence when event order matters.

## One app reference

The starter guidance below applies when working in a One app that uses Onyxia.

A One app is built with One: React, HTML and CSS in one set of files that runs on the web and as a native app on iOS, macOS, Android and Linux.

### Read the docs in this project

One's documentation is in `.one/docs/`. Start with `.one/docs/README.md`. `one mcp` gives a coding agent the same docs with search, plus `one check` and `one verify`. One 3 is not One 2, Vite, Metro or React Native, so look an API up before you use it.

### Write HTML and CSS

- Build screens from HTML elements (`main`, `section`, `header`, `nav`, `button`, `input`, `ul`, `a`, `img`). Style them with camelCase inline styles typed as `One.CSSProperties`, with CSS Modules (`*.module.css`), or with `style()` classes from `one`. CSS variables and `light-dark()` work on every platform.
- Never import React Native components (`View`, `Text`, `Pressable`, `ScrollView`, `FlatList`, `StyleSheet`).
- Prefer shared `.ts` and `.tsx` implementations and use One's cross-platform APIs when they cover the behavior. Use `.<platform>.ts` or `.<platform>.tsx` only for the implementation that must differ because One has no shared way to support it. Keep callers and shared UI in ordinary files and import platform implementations without the platform suffix.
- Pad the top and bottom of a screen with `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`, or use `SafeArea.View` from `one/ui`.
- Keep `tsconfig.json` on One's app preset. It is what flags browser-only code in shared files.

### Use one/ui and One

- Import controls such as `import { Dialog } from 'one/ui'` and use `<Dialog.Root presentation="adaptive">`. See `.one/docs/app-model.md` for the catalog.
- `One.*` holds device services: haptics, notifications, purchases, passkeys, storage, the clipboard, speech and more.
- For data, a route's `loader` export and `+api.ts` routes work with any backend, and `one/data` gives typed SQLite schemas and migrations. See `.one/docs/data.md`.
- Drive continuous motion with `useValue` from `one/values` and the `motion` prop, and drags with `useGesture` from `one/gestures`. Neither re-renders React.
- Move heavy work off the UI thread by starting a top-level `export async function` with `'use background'`.

### Check every change

1. `one check` reports JSX, CSS, import and type errors for every platform. Fix all of them before you run or build.
2. `one test` runs the `*.one.test.ts` files, written with `import { expect, open, test } from 'one/test'`. Use `one test --grep <pattern>` (or `-g`) to run cases whose names match a regular expression.
3. `one verify` builds the production web app, runs the tests, and audits every static page and one path per dynamic route in light and dark.

`one dev` runs the app with hot reload. `one build --target ios-simulator` builds a native app; the other targets are in `.one/docs/one-build.md`.

On macOS Golden Gate, open Device Hub to view and interact with the iOS simulator. Use `xcrun simctl` for command-line simulator operations.

## Release notes

Never mention specific One versions in changelog entries or documentation. One v3 is still in alpha and moving quickly. Describe the affected behavior, host, or required capability instead.

Add a short Markdown file under `.changelog/` for each user-facing change worth calling out. Start with YAML frontmatter containing a numeric `hype` score from 0 to 100, inclusive. Follow it with a level-three heading and describe what users can do or what behavior changed. The release PR collects the notes into `CHANGELOG.md` from highest to lowest hype, orders ties by filename, and consumes the entries on merge.

```text
---
hype: 75
---

### Release note heading
```

Release notes give readers a quick overview of what is new across the release. Summarize what users can do in a short paragraph or a few bullets. Consolidate related changes to an unreleased feature into its existing entry so it gets one overview. Call out compatibility changes explicitly.

Show every feature you highlight with a short, nearby code example. One snippet can cover several features if it demonstrates each one. Add more examples as needed. If a feature does not warrant an example, leave it for the module usage guide.

Put JSX inside a component and define the state, data, and callbacks it uses or pass them as typed props. Link to the module usage guide for full setup, additional examples, and API details.

When a changelog entry has known limitations, end it with a separate level-four `Limitations` heading (`#### Limitations`) that lists relevant restrictions, unsupported platforms, prerequisites, or behavior boundaries. Omit the section when none are known. Experimental status is not a limitation.

Keep pending `.changelog/` entries accurate as the release evolves. If an unreleased API or behavior changes, revise the existing entry and its examples to describe what will ship. Remove the entry if the change is dropped before release.

Omit changes to unpublished APIs from release notes. If an unpublished API is renamed, replaced, or removed, describe only what will ship and leave out migration instructions for earlier drafts. A pending `.changelog/` entry that introduces an API is usually a clue that the API is unpublished. If publication status is unclear, check the published release history before adding compatibility notes.

The release workflow maintains one draft PR from `main`. Set `.changelog/version` to choose an exact next version, including the first beta or promotion to stable. The release PR consumes this file with the notes. Without an override, betas increment their sequence number. Stable versions follow Conventional Commits since the last release tag, and a batch of notes with no feature or breaking commit gets a patch bump.

Full package tests run on draft release PRs and again when marked ready. Wait for the latest checks to pass before merging. Merging creates the GitHub release and starts the npm publishing workflow. GitHub prereleases publish under the npm `beta` tag.
