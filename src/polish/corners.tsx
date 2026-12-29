import { jsx, type JSX } from 'one/jsx-runtime'
import { createContext, useContext, useEffect, useMemo, useState, type Ref } from 'react'
import type { SmoothCornersProps } from 'onyxia/smooth-corners/index.js'
import { composeProps } from './compose.js'

/** A surface component with a matching path generator for semantic hosts. */
export type CornerRenderer = {
  /** Render a surface with its borders and shadows. */
  (props: SmoothCornersProps): JSX.Element
  /** Return SVG path data for a rounded host in layout pixels. */
  path(width: number, height: number, radius: number, topOnly?: boolean): string
}

export const Corners = createContext<CornerRenderer | false>(false)

export function useCornerSize<T extends HTMLElement>(
  ref: Ref<T> | undefined,
  enabled = true,
  readRadius = false,
) {
  const [element, setElement] = useState<T | null>(null)
  const [measurement, setMeasurement] = useState<{
    element: T
    width: number
    height: number
    radius?: number
  }>()

  const binding = useMemo(
    () =>
      enabled ? composeProps({ ref }, { ref: (node: T | null) => setElement(node) }).ref : ref,
    [enabled, ref],
  )

  useEffect(() => {
    if (!enabled || !element || typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      const box = entry?.borderBoxSize?.[0]

      if (!box) {
        return
      }

      const { inlineSize: width, blockSize: height } = box
      const css =
        !readRadius || typeof window === 'undefined'
          ? undefined
          : window.getComputedStyle?.(element)?.borderTopLeftRadius

      const radius = css?.endsWith('px') ? parseFloat(css) : undefined

      setMeasurement((previous) =>
        previous?.element === element &&
        previous.width === width &&
        previous.height === height &&
        previous.radius === radius
          ? previous
          : { element, width, height, radius },
      )
    })

    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  }, [element, enabled, readRadius])

  return {
    binding: binding as Ref<T> | undefined,
    size: enabled && measurement?.element === element ? measurement : undefined,
  }
}

type HostTag =
  | 'button'
  | 'div'
  | 'span'
  | 'input'
  | 'textarea'
  | 'label'
  | 'li'
  | 'fieldset'
  | 'select'

function rounded<Tag extends HostTag>(tag: Tag) {
  return function RoundedHost({
    topCornersOnly = false,
    cornerRadius = topCornersOnly ? 9 : 6,
    ...props
  }: JSX.IntrinsicElements[Tag] & { cornerRadius?: number; topCornersOnly?: boolean }) {
    const renderer = useContext(Corners)
    const { binding, size } = useCornerSize(
      props.ref as Ref<HTMLElement>,
      !!renderer && !props.style?.clipPath && cornerRadius > 0,
      true,
    )

    const radius =
      typeof props.style?.borderRadius === 'number'
        ? props.style.borderRadius
        : (size?.radius ?? cornerRadius)

    const path = useMemo(
      () =>
        renderer && size && radius > 0 && Math.min(size.width, size.height) > radius * 2
          ? renderer.path(size.width, size.height, radius, topCornersOnly)
          : undefined,
      [renderer, size, radius, topCornersOnly],
    )

    // Keep focus outlines inside the clip without replacing the interactive host.
    return jsx(tag, {
      ...props,
      ref: binding,
      style: path
        ? { ...props.style, clipPath: `path("${path}")`, outlineOffset: -3 }
        : props.style,
    })
  }
}

export const Rounded: {
  [K in HostTag]: (
    props: JSX.IntrinsicElements[K] & { cornerRadius?: number; topCornersOnly?: boolean },
  ) => JSX.Element
} = {
  button: rounded('button'),
  div: rounded('div'),
  span: rounded('span'),
  input: rounded('input'),
  textarea: rounded('textarea'),
  label: rounded('label'),
  li: rounded('li'),
  fieldset: rounded('fieldset'),
  select: rounded('select'),
}
