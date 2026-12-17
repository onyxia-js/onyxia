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

## DevTools

The [DevTools repository](https://github.com/onyxia-js/devtools) owns the desktop app, panels, bridge, plugin, relay, and connected sandbox. Run `bun run sandbox` from that checkout. Onyxia supplies the app commands, controls, and tweak APIs that DevTools uses.
