import type { JSX } from 'one/jsx-runtime'
import { createElement, forwardRef, type ComponentType } from 'react'
import {
  Select as ControlSelect,
  type SelectPart,
  type SelectProps,
} from 'onyxia/controls/select.js'

import { cx } from 'onyxia/cx/index.js'
import { Rounded } from 'onyxia/polish/corners.js'

/** Button element props and the variant selections accepted by its Panda recipe. */
export type PandaButtonProps<Variants> = Omit<JSX.IntrinsicElements['button'], 'ref'> & {
  /** Options from the app's generated recipe, including app-defined variants. */
  variants?: Variants
  /** Skip the bound styles and use the caller's classes. */
  unstyled?: boolean
}

/** Select behavior, per-part CSS classes, and the app's Panda variant selections. */
export type PandaSelectProps<Variants> = SelectProps & {
  /** Options from the app's generated slot recipe, including app-defined variants. */
  variants?: Variants
}

type ControlClassName<ControlProps> = ControlProps extends {
  className?: infer ClassName
}
  ? ClassName
  : string

/** Props added when binding a class string or Panda recipe to a control. */
export type PandaControlProps<ControlProps, Variants> = ControlProps extends unknown
  ? Omit<ControlProps, 'className' | 'variants'> & {
      /** Options from the app's generated recipe, including app-defined variants. */
      variants?: Variants
      /** Adds app-generated Panda classes to the control's own class. */
      className?: ControlClassName<ControlProps>
    }
  : never

function mergeControlClass<ControlProps>(
  recipeClass: string,
  className: unknown,
): ControlClassName<ControlProps> {
  if (typeof className === 'function') {
    return ((state: unknown) =>
      cx(
        recipeClass,
        Reflect.apply(className, undefined, [state]) as string | undefined,
      )) as ControlClassName<ControlProps>
  }

  return cx(
    recipeClass,
    typeof className === 'string' ? className : undefined,
  ) as ControlClassName<ControlProps>
}

/**
 * Bind a class string or Panda recipe to a control that accepts `className`.
 * Caller classes follow the bound classes. Recipes infer the type of `variants`.
 * @featured
 */
export function createControl<ControlProps extends { className?: unknown }, Variants = never>(
  Control: ComponentType<ControlProps>,
  recipe: string | ((variants?: Variants) => string),
) {
  return function PandaControl({
    variants,
    className,
    ...props
  }: PandaControlProps<ControlProps, Variants>) {
    return createElement(Control, {
      ...props,
      className: mergeControlClass<ControlProps>(
        typeof recipe === 'string' ? recipe : recipe(variants),
        className,
      ),
    } as unknown as ControlProps)
  }
}

/**
 * Bind a generated Panda slot recipe to a control that exposes `classNames`.
 * The factory merges recipe classes with caller classes for each part and
 * keeps the control's behavior and props intact.
 * @featured
 */
export function createSlotControl<
  ControlProps extends {
    classNames?: Partial<Record<Parts, string>>
  },
  Variants,
  Parts extends string,
>(
  Control: ComponentType<ControlProps>,
  recipe: (variants?: Variants) => Partial<Record<Parts, string>>,
) {
  return function PandaSlotControl({
    variants,
    classNames,
    ...props
  }: Omit<ControlProps, 'classNames' | 'variants'> & {
    /** Options from the app's generated slot recipe. */
    variants?: Variants
    /** Adds classes to the generated classes for their matching parts. */
    classNames?: Partial<Record<Parts, string>>
  }) {
    const merged = { ...recipe(variants) }

    for (const part of Object.keys(classNames ?? {}) as Parts[]) {
      merged[part] = cx(merged[part], classNames?.[part])
    }

    return createElement(Control, {
      ...props,
      classNames: merged,
    } as unknown as ControlProps)
  }
}

/**
 * Bind a class string or Panda recipe to a native button element.
 * The button defaults to type="button" and accepts an element ref.
 * @featured
 */
export function createButton<Variants = never>(recipe: string | ((variants?: Variants) => string)) {
  return forwardRef<HTMLButtonElement, PandaButtonProps<Variants>>(function Button(
    { variants, className, type = 'button', unstyled, ...props },
    ref,
  ) {
    return (
      <Rounded.button
        {...props}
        ref={ref}
        type={type}
        className={cx(
          !unstyled && (typeof recipe === 'string' ? recipe : recipe(variants)),
          className,
        )}
      />
    )
  })
}

/**
 * Bind the app's generated Panda slot recipe to the Select from onyxia/controls.
 * Supply classNames to customize individual slots or unstyled to skip the recipe.
 * @featured
 */
export function createSelect<Variants>(
  recipe: (variants?: Variants) => Partial<Record<SelectPart, string>>,
) {
  return function Select({ variants, classNames, unstyled, ...props }: PandaSelectProps<Variants>) {
    const defaults = unstyled ? {} : recipe(variants)
    const merged = { ...defaults }

    for (const part of Object.keys(classNames ?? {}) as SelectPart[]) {
      merged[part] = cx(defaults[part], classNames?.[part])
    }

    return <ControlSelect {...props} unstyled classNames={merged} />
  }
}
