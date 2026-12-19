// One's value objects work independently of React. Only their hook lifetimes
// need to belong to Octane.
import {
  cloneElement,
  descriptorChildren,
  isValidElement,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ElementDescriptor,
  type OctaneNode,
} from 'octane'

import { Values, type Value, type InterpolationOptions } from 'one/values'

export { Values }
export { platform } from 'one'

export function useValue<T>(initial: T) {
  const [value] = useState(() => Values.value(initial))

  useLayoutEffect(() => () => value.stopAnimation(), [value])
  return value
}

export function useDerive<T>(compute: () => T, deps: readonly unknown[]) {
  return useMemo(() => Values.derive(compute), deps)
}

export function useDeriveFields<T extends Record<string, number>>(
  compute: () => T,
  deps: readonly unknown[],
) {
  return useMemo(() => {
    const source = Values.derive(compute)

    return Object.fromEntries(
      Object.keys(source.get()).map((key) => [key, Values.derive(() => source.get()[key])]),
    )
  }, deps)
}

export function useInterpolate(
  input: Value<number>,
  from: readonly number[],
  to: readonly number[],
  options?: InterpolationOptions,
) {
  return useMemo(() => Values.interpolate(input, from, to, options), [input, from, to, options])
}

export function useReducedMotion() {
  const [reduced, set] = useState(false)

  useLayoutEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const read = () => set(query.matches)

    read()
    query.addEventListener('change', read)
    return () => query.removeEventListener('change', read)
  }, [])

  return reduced
}

export function useWindowSize() {
  const [size, set] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const read = () => set({ width: window.innerWidth, height: window.innerHeight })

    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])

  return size
}

export function useKeyboardValues() {
  const height = useValue(0)

  useLayoutEffect(() => {
    const viewport = window.visualViewport

    if (!viewport) {
      return
    }

    const read = () =>
      height.set(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop))

    read()
    viewport.addEventListener('resize', read)
    return () => viewport.removeEventListener('resize', read)
  }, [height])

  return { height }
}

// Swap only needs one current keyed layer. Keep departing layers until their
// DOM animations settle, without mounting One's React class for absolute layout.
export const Presence = descriptorChildren(function Presence({
  children,
}: {
  children: OctaneNode
}) {
  if (!isValidElement(children)) {
    throw Error('Swap requires one keyed layer')
  }

  const layers = useRef(new Map<string, ElementDescriptor>())
  const [, invalidate] = useState(0)
  const key = children.key

  useLayoutEffect(() => {
    layers.current.set(key, children)
  }, [children, key])

  const output: ElementDescriptor[] = []

  for (const [id, layer] of layers.current) {
    if (id === key) {
      continue
    }

    output.push(
      cloneElement(layer, {
        hidden: true,
        ref(node: HTMLElement | null) {
          if (!node) {
            return
          }

          let active = true
          const animations = node.getAnimations().map((a) => a.finished)

          void Promise.allSettled(animations).then(() => {
            if (active && layers.current.get(id) === layer) {
              layers.current.delete(id)
              invalidate((n) => n + 1)
            }
          })

          return () => {
            active = false
          }
        },
      }),
    )
  }

  output.push(children)
  return output
})
