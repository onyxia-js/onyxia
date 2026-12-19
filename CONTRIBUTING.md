# Contributing

## Formatting and linting

Install Bun dependencies, including the prebuilt formatter CLI.

```sh
bun install --frozen-lockfile
```

Run `bun run format` to format JavaScript and TypeScript and apply safe lint
fixes, including adding braces to control statements. Run
`bun run format:check` to check without writing. Both commands use
[`.oxfmtrc.json`](.oxfmtrc.json). Use `bun run lint:markdown` to check module
README conventions.

## Test the Octane package

The experimental [Octane package](octane/README.md) uses the same source as
Onyxia. From the repository root, install both locked dependency sets and run
the package checks with Bun, npm and Chrome available.

```sh
bun install --frozen-lockfile
bun install --cwd octane --frozen-lockfile --ignore-scripts
bun run --cwd octane test
```

The test builds the regular package in a temporary directory, then packs the
Octane edition in `octane/dist/`. For the tarball alone run
`bun run --cwd octane build`. Both builds need network access for Onyxia's
pinned Pulsar sources. The Octane build also clones the pinned One tag.
Set `ONYXIA_ONE_SOURCE` to reuse a local One checkout at the exact revision
in [the plugin](octane/renderer/plugin.ts). The checkout is only needed
when producing the package. Consumers use the bundled renderer. Pull requests run the package checks after draft mode.
Onyxia's regular build and npm release workflow stay independent.

Edit shared modules in `src/`. The [build](octane/build.ts) derives every public
path from the root export map and compares named exports with the regular
build. It runs the pinned official Octane codemod on a copy of the source,
applies [Onyxia-specific transforms](octane/transforms.ts), then compiles client
and server targets. The [One integration](octane/one.ts) recompiles selected
web primitives from the pinned One distribution. Check its internal imports,
hook calls and licensing when upgrading One.

The [consumer](octane/consumer) installs the packed tarball outside the checkout.
It imports every entry in both modes, checks the package's declarations and
exercises SSR and Chrome hydration. It also generates the starter, type-checks
it and compiles all four routes for web, Android and iOS. For the full
showcase check, set `ONE_CLI` to the executable that matches Onyxia’s One
dependency and run `ONYXIA_VERIFY_SHOWCASE=1 bun run --cwd octane test`.
This also builds the packed app for production and drives it in Chrome.
The version in `octane/package.json` determines the tarball version,
independently of the parent package. Bump it before an Octane release.

For native changes,
run the [starter](octane/README.md#start-a-one-app) on both hosts and check
that both controls change the enabled count. On the editing screen enter a
title and a two-line note. With the keyboard open, tap Clear fields and
check that both fields and the line count reset. Navigate back and open
the interaction screen. Drag the card in
both directions and check that it returns to center. Filter by `32` and check
that clearing the field restores all rows. Scroll to the last stop,
go back and open the page again to catch stale listeners. Check that each
gesture fires only once. Add a behavior check for new renderer
features. Review codemod diagnostics and browser dependencies for each new
entry, especially when it needs Bun, a server or a platform API.

### Check the installed Octane showcase on native

On a dedicated test device with the generated starter installed, run one of
these commands from the repository root. Use the serial for the running
Android emulator or the UDID and idb companion socket for the same booted
iOS simulator. The test restarts the starter and interacts with its controls.
It reads the accessibility tree. It does not build the app or start devices.

```sh
python3 octane/native-showcase.py --android "$ANDROID_SERIAL"
python3 octane/native-showcase.py --ios "$SIMULATOR_UDID" --companion "$IDB_SOCKET"
```

The iOS home screen action uses the starter's fixed row spacing. Android
also checks arrow selection, Tab navigation and Space activation.

## DevTools

Run `bun run devtools:preview` from the repository root on macOS to build Onyxia and open the sandbox's component previews. Select **Meter · Compare** to compare the examples in [Meter.preview.tsx](sandbox/components/Meter.preview.tsx). Edit **value** in Storage or **Diameter** in Adjustable. Add named exports in `sandbox/components/*.preview.tsx` to extend the catalog.

Run `bun run --cwd sandbox test:preview` after building to test the component window headlessly. The sandbox's `/devtools-preview` route also loads the published workspace and Styles panels with sample data. For a live relay and inspected demo app, run `bun run sandbox` in the [DevTools repository](https://github.com/onyxia-js/devtools).
