# Contributing

## Formatting and linting

Install Bun dependencies and the pinned Rust formatter for this checkout.

```sh
bun install --frozen-lockfile
rustup toolchain install 1.99.1 --profile minimal
bun run format:install
```

Run `bun run format` to apply formatting and safe lint fixes, including
adding braces to control statements. Use `bun run format:check` to check
without writing. `bun run lint` runs Biome's lint rules.

`onyxia-fmt` formats JavaScript and TypeScript source using
[`.oxfmtrc.json`](.oxfmtrc.json). Biome formats the other supported files
and continues to format generated documentation snippets.
