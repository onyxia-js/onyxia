# Octane-style formatting with Biome

Pass `--config-path=biome.octane.jsonc` to opt in. The configuration uses Biome's formatter with tabs, single quotes, and semicolons as needed. The GritQL plugin then adds blank lines after multiline statements and between runs of imports, exports, directives, declarations, and other statements. It keeps attached line comments with their statements and preserves block comment text.

```sh
# Check spacing on a file
bunx biome lint --config-path=biome.octane.jsonc --only=plugin src/example.ts

# Format, then apply spacing fixes to the formatter's output
bunx biome format --config-path=biome.octane.jsonc --write src/example.ts
bunx biome lint --config-path=biome.octane.jsonc --only=plugin --write src/example.ts
```

The preset uses Biome's `style/useBlockStatements` for Octane's `curly` rule. Biome classifies its fix as unsafe. To apply just the brace fix, run this before the formatting and spacing commands.

```sh
bunx biome lint --config-path=biome.octane.jsonc --only=style/useBlockStatements --write --unsafe src/example.ts
```

The spacing rule covers JS, TS, JSX, and TSX. `.tsrx` projection, Oxfmt output, and `xplat-disable*` comments remain specific to [Octane fmt](https://github.com/octane-xplat/fmt). The optional `noVar` rule is off by default. Enable `linter.rules.suspicious.noVar` if wanted. Biome also classifies that fix as unsafe.
