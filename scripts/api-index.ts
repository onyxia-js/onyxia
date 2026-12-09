import { join, relative, sep } from 'node:path'
import ts from 'typescript'

type ApiLink = { subpath: string; featured: boolean; platforms: string[] }

const platformNames: Record<string, string> = {
  android: 'Android',
  ios: 'iOS',
  linux: 'Linux',
  macos: 'macOS',
  web: 'Web',
  windows: 'Windows',
}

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
  const links = new Map<string, Map<string, ApiLink>>()

  function isLocal(node: ts.Declaration) {
    return relative(cwd, node.getSourceFile().fileName).startsWith(`src${sep}`)
  }

  function localDeclarations(symbol: ts.Symbol) {
    const resolved =
      symbol.flags & ts.SymbolFlags.Alias
        ? checker.getAliasedSymbol(symbol)
        : symbol

    return (resolved.declarations ?? []).filter(isLocal)
  }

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
      const jsExport = jsExports.find(
        (candidate) => candidate.getName() === name,
      )

      const declarations = jsExport
        ? [...localDeclarations(jsExport), ...localDeclarations(symbol)]
        : localDeclarations(symbol)

      const featured = declarations.some((node) =>
        ts.getJSDocTags(node).some((tag) => tag.tagName.text === 'featured'),
      )

      const platforms = declarations.flatMap((node) =>
        ts
          .getJSDocTags(node)
          .filter((tag) => tag.tagName.text === 'platform')
          .flatMap((tag) => {
            const comment = ts.getTextOfJSDocComment(tag.comment)?.trim()
            const names = comment?.toLowerCase().split(/\s+/) ?? []

            if (
              !names.length ||
              names.some((name) => !Object.hasOwn(platformNames, name))
            ) {
              throw new Error(
                `Invalid @platform tag for ${subpath} export ${name}`,
              )
            }

            return names
          }),
      )

      const declaration = declarations[0] ?? symbol.declarations?.find(isLocal)
      const file = declaration?.getSourceFile() ?? source
      const path = relative(cwd, file.fileName).split(sep).join('/')
      const line =
        declaration &&
        file.getLineAndCharacterOfPosition(declaration.getStart()).line + 1

      const target = line ? `${path}#L${line}` : path

      const targets = links.get(name) ?? new Map<string, ApiLink>()
      const existing = targets.get(target)

      targets.set(target, {
        subpath: existing?.subpath ?? `${packageName}${subpath.slice(1)}`,
        featured: existing?.featured || featured,
        platforms: [
          ...new Set([...(existing?.platforms ?? []), ...platforms]),
        ].sort(),
      })

      links.set(name, targets)
    }
  }

  const featuredLinks: string[] = []
  const otherLinks: string[] = []
  const platformLinks = new Map<string, string[]>()

  for (const [name, targets] of [...links].sort(([left], [right]) =>
    left.localeCompare(right, 'en'),
  )) {
    for (const [target, { subpath, featured, platforms }] of targets) {
      const title = targets.size > 1 ? ` "${subpath}"` : ''
      const link = `[\`${name}\`](${target}${title})`

      if (platforms.length) {
        const label = `${platforms.map((platform) => platformNames[platform]).join(' / ')} only`
        const section = platformLinks.get(label) ?? []

        section.push(link)
        platformLinks.set(label, section)
      } else {
        ;(featured ? featuredLinks : otherLinks).push(link)
      }
    }
  }

  const sections = [featuredLinks.join(',\n')]

  if (otherLinks.length) {
    sections.push(
      `<details>\n<summary>More APIs (${otherLinks.length})</summary>\n\n${otherLinks.join(',\n')}\n\n</details>`,
    )
  }

  for (const [label, section] of [...platformLinks].sort(([left], [right]) =>
    left.localeCompare(right, 'en'),
  )) {
    sections.push(`### ${label}\n\n${section.join(',\n')}`)
  }

  return sections.filter(Boolean).join('\n\n')
}
