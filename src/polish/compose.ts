import type { Ref } from 'react'

function mergeRefs(first: Ref<unknown>, second: Ref<unknown>) {
  return (node: unknown) => {
    const cleanups = [first, second].map((ref) => {
      if (typeof ref === 'function') {
        const cleanup = ref(node)

        return typeof cleanup === 'function' ? cleanup : () => ref(null)
      }

      if (ref) {
        ref.current = node
      }

      return () => {
        if (ref) {
          ref.current = null
        }
      }
    })

    if (node !== null) {
      return () => {
        for (const cleanup of cleanups) {
          cleanup()
        }
      }
    }
  }
}

function mergeStyles(first: Record<string, unknown>, second: Record<string, unknown>) {
  const result = { ...first, ...second }

  for (const key of ['transform', 'transition']) {
    const a = first[key],
      b = second[key]

    if (typeof a === 'string' && typeof b === 'string' && a !== 'none' && b !== 'none') {
      result[key] = a + (key === 'transform' ? ' ' : ', ') + b
    }
  }

  return result
}

type Combined<T extends readonly object[]> = T extends readonly [
  infer A,
  ...infer B extends object[],
]
  ? A & Combined<B>
  : unknown

/** Combine host props in order. Chain handlers and refs, join classes, transforms and transitions, and let later scalar values win. */
export function composeProps<T extends readonly object[]>(...sources: T): Combined<T> {
  const result: Record<string, unknown> = {}

  for (const source of sources) {
    for (const [key, next] of Object.entries(source)) {
      if (next === undefined) {
        continue
      }

      const prev = result[key]

      if (prev && next && key === 'className') {
        result[key] = prev + ' ' + next
      } else if (prev && next && key === 'style') {
        result[key] = mergeStyles(prev as Record<string, unknown>, next)
      } else if (prev && next && key === 'ref') {
        result[key] = mergeRefs(prev as Ref<unknown>, next)
      } else if (/^on[A-Z]/.test(key) && typeof prev === 'function' && typeof next === 'function') {
        result[key] = (...args: unknown[]) => {
          prev(...args)
          return next(...args)
        }
      } else {
        result[key] = next
      }
    }
  }

  return result as Combined<T>
}
