// Keep the catalog and the four Onyxia views. Octane apps supply json-render's
// framework-independent store in place of a React provider.
import {
  resolveBindings,
  resolvePropValue,
  type StateStore,
  type UIElement,
} from '@json-render/core'

import { createElement, useSyncExternalStore, type OctaneNode } from 'octane'

type View = (props: {
  props: Record<string, unknown>
  children?: OctaneNode
  bindings?: Record<string, string>
  store?: StateStore
}) => OctaneNode

export type Components<C extends { data: { components: object } }> = {
  [K in keyof C['data']['components']]: View
}

interface RenderProps {
  element: UIElement
  children?: OctaneNode
  bindings?: Record<string, string>
  store?: StateStore
}

export type ComponentRegistry = Record<string, (input: RenderProps) => OctaneNode>

const empty = {}
const snapshot = () => empty
const subscribe = () => () => {}

export function defineRegistry(_catalog: unknown, options: { components: Record<string, View> }) {
  const registry: ComponentRegistry = {}

  for (const [name, view] of Object.entries(options.components)) {
    registry[name] = function Entry({ element, children, bindings, store }) {
      const stateModel = useSyncExternalStore(
        store?.subscribe ?? subscribe,
        store?.getSnapshot ?? snapshot,
        store?.getServerSnapshot ?? store?.getSnapshot ?? snapshot,
      )

      const context = { stateModel }
      const raw = element.props
      const props = store
        ? Object.fromEntries(
            Object.entries(raw).map(([key, value]) => [key, resolvePropValue(value, context)]),
          )
        : raw

      return createElement(view, {
        props,
        children,
        store,
        bindings: bindings ?? resolveBindings(raw, context),
      })
    }
  }

  return { registry }
}
