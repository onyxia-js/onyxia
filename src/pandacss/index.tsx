import type { JSX } from 'one/jsx-runtime'
import { forwardRef } from 'react'
import {
  Select as ControlSelect,
  type SelectPart,
  type SelectProps,
} from '../controls/select'

import { cx } from '../cx/index'

/** Button element props and the variant selections accepted by its Panda recipe. */
export type PandaButtonProps<Variants> = Omit<
  JSX.IntrinsicElements['button'],
  'ref'
> & {
  /** Options from the app's generated recipe, including app-defined variants. */
  variants?: Variants
  /** Skip the recipe and use the caller's classes. */
  unstyled?: boolean
}

/** Select behavior, per-part CSS classes, and the app's Panda variant selections. */
export type PandaSelectProps<Variants> = SelectProps & {
  /** Options from the app's generated slot recipe, including app-defined variants. */
  variants?: Variants
}

/**
 * Bind the app's generated Panda button recipe to a native button element.
 * The button defaults to type="button" and accepts an element ref.
 * @featured
 */
export function createButton<Variants>(
  recipe: (variants?: Variants) => string,
) {
  return forwardRef<HTMLButtonElement, PandaButtonProps<Variants>>(
    function Button(
      { variants, className, type = 'button', unstyled, ...props },
      ref,
    ) {
      return (
        <button
          {...props}
          ref={ref}
          type={type}
          className={cx(!unstyled && recipe(variants), className)}
        />
      )
    },
  )
}

/**
 * Bind the app's generated Panda slot recipe to the Select from onyxia/controls.
 * Supply classNames to customize individual slots or unstyled to skip the recipe.
 * @featured
 */
export function createSelect<Variants>(
  recipe: (variants?: Variants) => Partial<Record<SelectPart, string>>,
) {
  return function Select({
    variants,
    classNames,
    unstyled,
    ...props
  }: PandaSelectProps<Variants>) {
    const defaults = unstyled ? {} : recipe(variants)
    const merged = { ...defaults }

    for (const part of Object.keys(classNames ?? {}) as SelectPart[]) {
      merged[part] = cx(defaults[part], classNames?.[part])
    }

    return <ControlSelect {...props} unstyled classNames={merged} />
  }
}
