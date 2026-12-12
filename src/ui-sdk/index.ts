import type { OptionsOf, Primitive, PropsOf, SlotName, StateOf } from '@ui-sdk/core'

import {
  createParts as createReactParts,
  renderElement,
  type Parts,
  type RenderProp,
} from '@ui-sdk/react/primitive'

import { platform } from 'one'
import type { JSX } from 'one/jsx'
import { jsx as oneJsx } from 'one/jsx-runtime'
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
  style?: JSX.IntrinsicElements[T]['style'] | ((state: State) => JSX.IntrinsicElements[T]['style'])
  render?: RenderProp<State>
}

type Part<P extends Primitive, Slot extends SlotName<P>, T extends Tag, Named> = (
  props: Named & Omit<ElementProps<T, StateOf<P, Slot>>, keyof Named>,
) => ReactElement | null

type RootSlot<P extends Primitive> = 'root' & SlotName<P>

type OneParts<P extends Primitive, Tags extends SlotTags<P>> = {
  Root: Tags extends { root: infer T extends Tag }
    ? Part<P, RootSlot<P>, T, OptionsOf<P> & PropsOf<P, RootSlot<P>>>
    : Parts<P, Tags>['Root']
} & {
  [Slot in SlotName<P> as Slot extends Exclude<keyof Tags, 'root'> ? Pascal<Slot> : never]: Part<
    P,
    Slot,
    Tags[Slot] & Tag,
    PropsOf<P, Slot>
  >
}

type CreatePartsResult<P extends Primitive, Tags extends SlotTags<P>> = P extends {
  generic?: object
}
  ? Parts<P, Tags>
  : OneParts<P, Tags>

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
export function createParts<P extends Primitive, const Tags extends SlotTags<P>>(
  primitive: P,
  tags: Tags,
): CreatePartsResult<P, Tags> {
  // Both runtimes render the same React elements. One supplies the host
  // implementation and accepts its own event, ref, style and motion props.
  installFieldsetInterface()
  installPerformanceEntries()

  const parts = createReactParts(primitive, tags)

  // Native document globals may not exist until after modules are evaluated.
  const native = platform !== 'web'

  const slotTags = new Map(
    Object.entries(tags).map(([slot, tag]) => [
      slot
        .split('-')
        .map((part) => part[0]?.toUpperCase() + part.slice(1))
        .join(''),
      tag as Tag,
    ]),
  )

  for (const [name, Part] of Object.entries(parts)) {
    const tag = slotTags.get(name)

    if (!tag) {
      continue
    }

    const hostTag = tag

    type RefProps = {
      ref?: Ref<HTMLElement>
      motion?: unknown
      render?: RenderProp
    }

    const HostPart = Part as (props: RefProps) => ReactElement | null

    function OneHostPart({ ref, motion, render, ...props }: RefProps) {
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

      const oneRender =
        motion !== undefined && typeof render !== 'function'
          ? (slotProps: Record<string, unknown>, state: unknown) => {
              if (render === undefined) {
                return oneJsx(hostTag, { ...slotProps, motion })
              }

              const element = renderElement(
                hostTag,
                { ...slotProps, motion },
                render,
                state,
              )

              return typeof element.type === 'string'
                ? oneJsx(
                    element.type as Tag,
                    element.props,
                    element.key ?? undefined,
                  )
                : element
            }
          : render

      return createElement(HostPart, {
        ...props,
        motion,
        render: oneRender,
        ref: native ? hostRef : ref,
      })
    }

    Object.assign(parts, { [name]: OneHostPart })
  }

  return parts as CreatePartsResult<P, Tags>
}
