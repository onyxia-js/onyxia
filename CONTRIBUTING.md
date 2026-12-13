# Contributing

## Formatting and linting

Install Bun dependencies, including the prebuilt formatter CLI.

```sh
bun install --frozen-lockfile
```

Run `bun run format` to apply formatting and safe lint fixes, including
adding braces to control statements. Use `bun run format:check` to check
without writing. `bun run lint` runs Biome's lint rules.

`onyxia-fmt` formats JavaScript and TypeScript source using
[`.oxfmtrc.json`](.oxfmtrc.json). Biome formats the other supported files
and continues to format generated documentation snippets.
