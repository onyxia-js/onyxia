import type {
  OptionsOf,
  Primitive,
  PropsOf,
  SlotName,
  StateOf,
} from '@ui-sdk/core'

import {
  createParts as createReactParts,
  type Parts,
  type RenderProp,
} from '@ui-sdk/react/primitive'

import type { JSX } from 'one/jsx'
import {
  createElement,
  type ReactElement,
  type JSX as ReactJSX,
  type ReactNode,
  type Ref,
  useCallback,
} from 'react'

import {
  installFieldsetInterface,
  installPerformanceEntries,
  installRootDocumentMethods,
} from 'onyxia/ui-sdk/compat.js'

type Tag = keyof JSX.IntrinsicElements & keyof ReactJSX.IntrinsicElements
type SlotTags<P extends Primitive> = { [Slot in SlotName<P>]?: Tag }
type Pascal<Name extends string> = Name extends `${infer Head}-${infer Tail}`
  ? `${Capitalize<Head>}${Pascal<Tail>}`
  : Capitalize<Name>

type ElementProps<T extends Tag, State> = Omit<
  JSX.IntrinsicElements[T],
  'children' | 'className' | 'style'
> & {
  children?: ReactNode | ((state: State) => ReactNode)
  className?: string | ((state: State) => string | undefined)
  style?:
    | JSX.IntrinsicElements[T]['style']
    | ((state: State) => JSX.IntrinsicElements[T]['style'])
  render?: RenderProp<State>
}

type Part<
  P extends Primitive,
  Slot extends SlotName<P>,
  T extends Tag,
  Named,
> = (
  props: Named & Omit<ElementProps<T, StateOf<P, Slot>>, keyof Named>,
) => ReactElement | null

type RootSlot<P extends Primitive> = 'root' & SlotName<P>

type OneParts<P extends Primitive, Tags extends SlotTags<P>> = {
  Root: Tags extends { root: infer T extends Tag }
    ? Part<P, RootSlot<P>, T, OptionsOf<P> & PropsOf<P, RootSlot<P>>>
    : Parts<P, Tags>['Root']
} & {
  [Slot in SlotName<P> as Slot extends Exclude<keyof Tags, 'root'>
    ? Pascal<Slot>
    : never]: Part<P, Slot, Tags[Slot] & Tag, PropsOf<P, Slot>>
}

type CreatePartsResult<
  P extends Primitive,
  Tags extends SlotTags<P>,
> = P extends { generic?: object } ? Parts<P, Tags> : OneParts<P, Tags>

/**
 * Renders UI SDK slots as One elements. The returned `Root` owns the
 * primitive instance and shares it with the other parts.
 *
 * @example
 * ```tsx
 * import { toggle } from '@ui-sdk/core/toggle'
 * import { createParts } from 'onyxia/ui-sdk'
 *
 * const { Root: ToggleButton } = createParts(toggle, { root: 'button' })
 *
 * function MuteControl() {
 *   return <ToggleButton aria-label="Mute" />
 * }
 * ```
 *
 * @featured
 */
export function createParts<
  P extends Primitive,
  const Tags extends SlotTags<P>,
>(
  primitive: P,
  tags: Tags,
): CreatePartsResult<P, Tags> {
  // Both runtimes render the same React elements. One supplies the host
  // implementation and accepts its own event, ref, style and motion props.
  installFieldsetInterface()
  installPerformanceEntries()

  const parts = createReactParts(primitive, tags)

  if (typeof document !== 'undefined' && !('createElement' in document)) {
    for (const [name, Part] of Object.entries(parts)) {
      if (name === 'Root' && !tags.root) {
        continue
      }

      type RefProps = { ref?: Ref<HTMLElement> }
      const HostPart = Part as (props: RefProps) => ReactElement | null

      function OneHostPart({ ref, ...props }: RefProps) {
        // Install the root's host methods before the SDK binds the element.
        const hostRef = useCallback(
          (element: HTMLElement | null) => {
            installRootDocumentMethods(element)
            if (typeof ref === 'function') {
              return ref(element)
            }

            if (ref) {
              ref.current = element
            }
          },
          [ref],
        )

        return createElement(HostPart, { ...props, ref: hostRef })
      }

      Object.assign(parts, { [name]: OneHostPart })
    }
  }

  return parts as CreatePartsResult<P, Tags>
}
