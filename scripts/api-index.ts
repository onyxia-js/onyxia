import { join, relative, sep } from 'node:path'
import ts from 'typescript'

export function renderApiIndex(
  cwd: string,
  packageName: string,
  moduleExports: Record<string, { types: string; default: string }>,
) {
  const entries = Object.entries(moduleExports).map(([subpath, paths]) => {
    const sourceStem = join(
      cwd,
      paths.types.replace(/^\.\/dist\//, 'src/'),
    ).replace(/\.d\.ts$/, '')

    const entry = ['.ts', '.tsx', '.d.ts']
      .map((extension) => sourceStem + extension)
      .find(ts.sys.fileExists)

    if (!entry) {
      throw new Error(`Missing source entry for ${subpath}`)
    }

    // Handwritten declarations can describe a separate JavaScript implementation.
    const js = join(cwd, paths.default.replace(/^\.\/dist\//, 'src/'))
    const implementation = ts.sys.fileExists(js) ? js : undefined

    return { subpath, entry, implementation }
  })

  const program = ts.createProgram(
    entries.flatMap(({ entry, implementation }) =>
      implementation ? [entry, implementation] : [entry],
    ),
    {
      allowJs: true,
      jsx: ts.JsxEmit.Preserve,
      module: ts.ModuleKind.Preserve,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      types: [],
    },
  )

  const checker = program.getTypeChecker()
  const links = new Map<string, Map<string, string>>()

  for (const { subpath, entry, implementation } of entries) {
    const source = program.getSourceFile(entry)
    const module = source && checker.getSymbolAtLocation(source)

    if (!source || !module) {
      throw new Error(`Could not read exports from ${entry}`)
    }

    const js = implementation && program.getSourceFile(implementation)
    const jsModule = js ? checker.getSymbolAtLocation(js) : undefined
    const jsExports = jsModule ? checker.getExportsOfModule(jsModule) : []

    for (const symbol of checker.getExportsOfModule(module)) {
      const name = symbol.getName()
      const exported =
        jsExports.find((candidate) => candidate.getName() === name) ?? symbol

      const resolved =
        exported.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(exported)
          : exported

      const declaration = [resolved, exported, symbol]
        .flatMap((candidate) => candidate.declarations ?? [])
        .find((node) =>
          relative(cwd, node.getSourceFile().fileName).startsWith(`src${sep}`),
        )

      const file = declaration?.getSourceFile() ?? source
      const path = relative(cwd, file.fileName).split(sep).join('/')
      const line =
        declaration &&
        file.getLineAndCharacterOfPosition(declaration.getStart()).line + 1

      const target = line ? `${path}#L${line}` : path

      const targets = links.get(name) ?? new Map<string, string>()

      if (!targets.has(target)) {
        targets.set(target, `${packageName}${subpath.slice(1)}`)
      }

      links.set(name, targets)
    }
  }

  return [...links]
    .sort(([left], [right]) => left.localeCompare(right, 'en'))
    .flatMap(([name, targets]) =>
      [...targets].map(([target, subpath]) => {
        const title = targets.size > 1 ? ` "${subpath}"` : ''

        return `[\`${name}\`](${target}${title})`
      }),
    )
    .join(',\n')
}
