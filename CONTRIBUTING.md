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

## Building

Run `bun run build` to compile Onyxia. The build uses Node.js 22.12 or later to run ArkType’s `ark emit` after TypeScript, so the packaged validators use `arktype/runtime`.

## Octane package

The [`@onyxia-js/octane` package](https://github.com/onyxia-js/one-octane/tree/main/octane) builds Onyxia’s shared source for Octane. Its [build and release runbook](https://github.com/onyxia-js/one-octane/blob/main/.agents/octane.md) covers testing a local Onyxia checkout and verifying the packed consumer.

After publishing Onyxia to npm, the release workflow dispatches the Octane
publish workflow with the exact Onyxia release tag. Set `OCTANE_DISPATCH_TOKEN`
in Onyxia’s Actions secrets to a fine-grained GitHub token with **Actions:
write** access to `onyxia-js/one-octane`. If dispatch fails, run [Publish Octane
beta](https://github.com/onyxia-js/one-octane/actions/workflows/publish-octane.yml)
manually with that tag.

## DevTools

Run `bun run devtools:preview` from the repository root on macOS to build Onyxia and open the sandbox's component previews. Select **Meter · Compare** to compare the examples in [Meter.preview.tsx](sandbox/components/Meter.preview.tsx). Edit **value** in Storage or **Diameter** in Adjustable. Add named exports in `sandbox/components/*.preview.tsx` to extend the catalog.

Run `bun run --cwd sandbox test:preview` after building to test the component window headlessly. The sandbox's `/devtools-preview` route also loads the published workspace and Styles panels with sample data. For a live relay and inspected demo app, run `bun run sandbox` in the [DevTools repository](https://github.com/onyxia-js/devtools).

## DevTools releases

Each successful npm publication dispatches [Sync Onyxia release](https://github.com/onyxia-js/devtools/actions/workflows/sync-onyxia.yml)
with the exact Onyxia tag. Install that workflow on DevTools main first. Set
`DEVTOOLS_DISPATCH_TOKEN` in Onyxia’s Actions secrets to a fine-grained GitHub
token with Actions write access to `onyxia-js/devtools`.

Dispatch confirms that GitHub accepted the request. Check the downstream run
and [DevTools npm publication](https://github.com/onyxia-js/devtools/actions/workflows/release.yml)
for completion. Retry a failed dispatch or sync by running Sync Onyxia release
on DevTools main with the same tag. Once the DevTools GitHub release exists,
retry Publish to npm in DevTools with that tag. Leave Onyxia’s publication intact.
