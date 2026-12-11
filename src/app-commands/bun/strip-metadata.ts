import ts from 'typescript'

const moduleName = 'onyxia/app-commands'
const declarations = new Set([
  'registerAppCommand',
  'defineAppCommand',
  'useAppCommand',
  'defineEffect',
])

function unwrap(expression: ts.Expression): ts.Expression {
  while (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isTypeAssertionExpression(expression) ||
    ts.isNonNullExpression(expression)
  ) {
    expression = expression.expression
  }

  return expression
}

function propertyName(name: ts.PropertyName | undefined) {
  return name &&
    (ts.isIdentifier(name) ||
      ts.isStringLiteral(name) ||
      ts.isNumericLiteral(name))
    ? name.text
    : undefined
}

function isStaticMetadata(expression: ts.Expression): boolean {
  const value = unwrap(expression)

  return (
    ts.isStringLiteralLike(value) ||
    ts.isNumericLiteral(value) ||
    value.kind === ts.SyntaxKind.TrueKeyword ||
    value.kind === ts.SyntaxKind.FalseKeyword ||
    value.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isObjectLiteralExpression(value) &&
      value.properties.every(
        (property) =>
          ts.isPropertyAssignment(property) &&
          propertyName(property.name) !== undefined &&
          isStaticMetadata(property.initializer),
      ))
  )
}

export function stripMetadata(path: string, source: string) {
  if (!source.includes(moduleName)) {
    return
  }

  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const imports = new Map<ts.Node, 'named' | 'namespace'>()

  for (const statement of file.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== moduleName ||
      statement.importClause?.isTypeOnly
    ) {
      continue
    }

    const bindings = statement.importClause?.namedBindings

    if (bindings && ts.isNamespaceImport(bindings)) {
      imports.set(bindings, 'namespace')
    } else if (bindings) {
      for (const binding of bindings.elements) {
        if (
          !binding.isTypeOnly &&
          declarations.has((binding.propertyName ?? binding.name).text)
        ) {
          imports.set(binding, 'named')
        }
      }
    }
  }

  if (!imports.size) {
    return
  }

  // Bind the source file in isolation so imports and shadowed locals can be
  // distinguished without resolving the app's dependency graph.
  const checker = ts
    .createProgram(
      [path],
      { noLib: true, noResolve: true },
      {
        ...ts.createCompilerHost({}),
        getSourceFile: (name) => (name === path ? file : undefined),
      },
    )
    .getTypeChecker()

  function importKind(identifier: ts.Identifier) {
    const declaration =
      checker.getSymbolAtLocation(identifier)?.declarations?.[0]

    return declaration && imports.get(declaration)
  }

  function isRegistration(expression: ts.Expression) {
    const callee = unwrap(expression)

    if (ts.isIdentifier(callee)) {
      return importKind(callee) === 'named'
    }

    if (
      ts.isPropertyAccessExpression(callee) &&
      ts.isIdentifier(callee.expression)
    ) {
      return (
        declarations.has(callee.name.text) &&
        importKind(callee.expression) === 'namespace'
      )
    }

    return false
  }

  const edits: { start: number; end: number }[] = []
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    file.languageVariant,
    source,
  )

  function remove(property: ts.PropertyAssignment) {
    scanner.setTextPos(property.end)

    const end =
      scanner.scan() === ts.SyntaxKind.CommaToken
        ? scanner.getTextPos()
        : property.end

    edits.push({ start: property.getStart(file), end })
  }

  function visitProperties(
    expression: ts.Expression,
    visit: (name: string, property: ts.PropertyAssignment) => void,
  ) {
    const object = unwrap(expression)

    if (!ts.isObjectLiteralExpression(object)) {
      return
    }

    const names = new Set<string>()
    const assignments: [string, ts.PropertyAssignment][] = []

    // With spreads, computed keys or duplicates, removing a property could
    // expose another value for the same key.
    for (const property of object.properties) {
      const name = propertyName(property.name)

      if (name === undefined || names.has(name)) {
        return
      }

      names.add(name)
      if (ts.isPropertyAssignment(property)) {
        assignments.push([name, property])
      }
    }

    for (const [name, property] of assignments) {
      visit(name, property)
    }
  }

  function removeStatic(property: ts.PropertyAssignment) {
    if (isStaticMetadata(property.initializer)) {
      remove(property)
    }
  }

  function visitField(field: ts.Expression) {
    visitProperties(field, (name, property) => {
      if (name === 'description') {
        removeStatic(property)
      } else if (name === 'fields') {
        visitFields(property.initializer)
      } else if (name === 'items') {
        visitField(property.initializer)
      }
    })
  }

  function visitFields(fields: ts.Expression) {
    visitProperties(fields, (_, field) => visitField(field.initializer))
  }

  function visit(node: ts.Node) {
    if (
      ts.isCallExpression(node) &&
      node.arguments[0] &&
      isRegistration(node.expression)
    ) {
      visitProperties(node.arguments[0], (name, property) => {
        if (name === 'description' || name === 'effects') {
          removeStatic(property)
        } else if (name === 'availability' || name === 'execution') {
          const metadata = name === 'availability' ? 'readyWhen' : 'retryable'

          visitProperties(property.initializer, (key, value) => {
            if (key === metadata) {
              removeStatic(value)
            }
          })
        } else if (name === 'input' || name === 'result') {
          visitProperties(property.initializer, (key, value) => {
            if (key === 'fields') {
              visitFields(value.initializer)
            }
          })
        }
      })
    }

    ts.forEachChild(node, visit)
  }

  visit(file)

  if (!edits.length) {
    return
  }

  let contents = ''
  let cursor = 0

  for (const { start, end } of edits.sort((a, b) => a.start - b.start)) {
    // Keep source positions for diagnostics and the bundler's source maps.
    contents +=
      source.slice(cursor, start) +
      source.slice(start, end).replace(/[^\r\n\u2028\u2029]/g, ' ')

    cursor = end
  }

  return contents + source.slice(cursor)
}
