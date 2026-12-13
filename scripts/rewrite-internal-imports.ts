import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const outputRoot = path.resolve('dist')

// Keep deep source aliases private; the package export map stays explicit.

function visit(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name)

    return entry.isDirectory() ? visit(file) : [file]
  })
}

function relativeModulePath(importer: string, specifier: string): string {
  const target = path.resolve(outputRoot, specifier)

  if (!target.startsWith(`${outputRoot}${path.sep}`)) {
    throw new Error(`Internal import escapes the output directory: onyxia/${specifier}`)
  }

  if (!specifier.endsWith('.js') || !existsSync(target)) {
    throw new Error(`Cannot find built module for onyxia/${specifier}`)
  }

  const relative = path.relative(path.dirname(importer), target).split(path.sep).join('/')

  return relative.startsWith('.') ? relative : `./${relative}`
}

function findModuleSpecifier(node: ts.Node): ts.StringLiteral | undefined {
  if (
    (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
    node.moduleSpecifier &&
    ts.isStringLiteral(node.moduleSpecifier)
  ) {
    return node.moduleSpecifier
  }

  if (
    ts.isCallExpression(node) &&
    node.expression.kind === ts.SyntaxKind.ImportKeyword &&
    node.arguments[0] &&
    ts.isStringLiteral(node.arguments[0])
  ) {
    return node.arguments[0]
  }

  if (
    ts.isImportTypeNode(node) &&
    ts.isLiteralTypeNode(node.argument) &&
    ts.isStringLiteral(node.argument.literal)
  ) {
    return node.argument.literal
  }
}

for (const file of visit(outputRoot)) {
  if (!/\.(?:[cm]?js|[cm]?ts|tsx)$/.test(file)) {
    continue
  }

  const source = readFileSync(file, 'utf8')
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx')
      ? ts.ScriptKind.TSX
      : file.endsWith('.js')
        ? ts.ScriptKind.JS
        : ts.ScriptKind.TS,
  )

  const replacements: Array<{ start: number; end: number; value: string }> = []
  function visitNode(node: ts.Node) {
    const specifier = findModuleSpecifier(node)

    if (specifier?.text.startsWith('onyxia/') && specifier.text.endsWith('.js')) {
      replacements.push({
        start: specifier.getStart(sourceFile) + 1,
        end: specifier.end - 1,
        value: relativeModulePath(file, specifier.text.slice('onyxia/'.length)),
      })
    }

    ts.forEachChild(node, visitNode)
  }

  visitNode(sourceFile)
  if (replacements.length) {
    let rewritten = source

    for (const replacement of replacements.reverse()) {
      rewritten =
        rewritten.slice(0, replacement.start) + replacement.value + rewritten.slice(replacement.end)
    }

    writeFileSync(file, rewritten)
  }
}
