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

The test builds a tarball in `octane/dist/`, installs it in a temporary consumer
and checks types, state behavior, server rendering and Chrome hydration. The
browser check covers the field subscription test that normally depends on
React's test renderer. For the tarball alone, run `bun run --cwd octane build`.
Pull requests run the package checks once they leave draft mode. The normal
Onyxia build and npm releases stay unchanged.

Edit the shared modules in `src/`. The [build script](octane/build.ts) stages
only the selected modules, runs the pinned official Octane codemod and applies
checked fixes for the context provider and server snapshots. It compiles both
targets to supply Octane's hook keys. When adding a subpath, review the
codemod report and allowed imports, extend the export list and exercise the
packed entry in [the consumer](octane/consumer). Keep renderer-specific changes
in the build and regenerate from source on every release.

## DevTools

Run `bun run devtools:preview` from the repository root on macOS to build Onyxia and open the sandbox's component previews. Select **Meter · Compare** to compare the examples in [Meter.preview.tsx](sandbox/components/Meter.preview.tsx). Edit **value** in Storage or **Diameter** in Adjustable. Add named exports in `sandbox/components/*.preview.tsx` to extend the catalog.

Run `bun run --cwd sandbox test:preview` after building to test the component window headlessly. The sandbox's `/devtools-preview` route also loads the published workspace and Styles panels with sample data. For a live relay and inspected demo app, run `bun run sandbox` in the [DevTools repository](https://github.com/onyxia-js/devtools).
