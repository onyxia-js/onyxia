const forbidden = new Set(['__proto__', 'prototype', 'constructor', '$form'])

export function parts(path: string): string[] {
  const keys = path.split('.')

  if (keys.some((key) => !key || forbidden.has(key))) {
    throw new Error(`Invalid field path: ${path}`)
  }

  return keys
}

export function read(value: unknown, path: string): unknown {
  let current = value

  for (const key of parts(path)) {
    if (
      current === null ||
      typeof current !== 'object' ||
      !Object.hasOwn(current, key)
    ) {
      return undefined
    }

    current = (current as Record<string, unknown>)[key]
  }

  return current
}

export function write(value: object, path: string, next: unknown) {
  const keys = parts(path)
  const key = keys.pop()

  if (key === undefined) {
    throw new Error(`Invalid field path: ${path}`)
  }

  let current: unknown = value

  for (const segment of keys) {
    if (
      current === null ||
      typeof current !== 'object' ||
      !Object.hasOwn(current, segment)
    ) {
      throw new Error(`Missing parent for ${path}`)
    }

    current = (current as Record<string, unknown>)[segment]
  }

  if (current === null || typeof current !== 'object') {
    throw new Error(`Missing parent for ${path}`)
  }

  ;(current as Record<string, unknown>)[key] = clone(next)
}

export function clone<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(clone) as T
  }

  if (value && typeof value === 'object') {
    if (
      Object.getPrototypeOf(value) !== Object.prototype &&
      Object.getPrototypeOf(value) !== null
    ) {
      throw new Error('Form values must contain plain objects and arrays')
    }

    const result: Record<string, unknown> = {}

    for (const [key, child] of Object.entries(value)) {
      if (!key || key.includes('.') || forbidden.has(key)) {
        throw new Error(`Invalid form key: ${key}`)
      }

      result[key] = clone(child)
    }

    return result as T
  }

  if (
    !['string', 'number', 'boolean', 'undefined'].includes(typeof value) &&
    value !== null
  ) {
    throw new Error('Unsupported form value')
  }

  return value
}

export function equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true
  }

  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return false
  }

  const ak = Object.keys(a),
    bk = Object.keys(b)

  return (
    ak.length === bk.length &&
    ak.every(
      (key) =>
        Object.hasOwn(b, key) &&
        equal(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key],
        ),
    )
  )
}

export function leaves(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') {
    return prefix ? [prefix] : []
  }

  return Object.entries(value).flatMap(([key, child]) =>
    leaves(child, prefix ? `${prefix}.${key}` : key),
  )
}

export function allPaths(value: unknown, prefix = ''): string[] {
  const children =
    value && typeof value === 'object'
      ? Object.entries(value).flatMap(([key, child]) =>
          allPaths(child, prefix ? `${prefix}.${key}` : key),
        )
      : []

  return prefix ? [prefix, ...children] : children
}

export function changed(a: unknown, b: unknown, prefix = ''): string[] {
  if (equal(a, b)) {
    return []
  }

  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return [prefix]
  }

  if (
    Array.isArray(a) &&
    Array.isArray(b) &&
    (a.length !== b.length ||
      a.some(
        (item, i) =>
          typeof item === 'object' &&
          item !== null &&
          b.some((other, j) => i !== j && equal(item, other)),
      ))
  ) {
    return [prefix]
  }

  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) =>
    changed(
      (a as Record<string, unknown>)[key],
      (b as Record<string, unknown>)[key],
      prefix ? `${prefix}.${key}` : key,
    ),
  )
}

export function overlaps(a: string, b: string) {
  return !a || !b || a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`)
}

export function objectReferences(
  value: unknown,
  path = '',
  result = new Map<string, object>(),
) {
  if (value && typeof value === 'object') {
    result.set(path, value)
    for (const [key, child] of Object.entries(value)) {
      objectReferences(child, path ? `${path}.${key}` : key, result)
    }
  }

  return result
}
