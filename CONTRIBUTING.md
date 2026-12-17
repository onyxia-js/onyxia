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

## DevTools desktop app

The [macOS app](https://github.com/onyxia-js/devtools) lives in its own repository. The shared DevTools modules, sandbox, and relay live here. Run `bun run devtools:sandbox` from this repository to open a paired browser tab, then start the desktop app from its checkout.
