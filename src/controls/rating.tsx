import {
  type RatingItemState,
  type RatingOptions,
  rating,
  ratingItemValues,
} from '@ui-sdk/core/rating'

import { Fragment, type ReactNode, useId } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
import styles from './controls.module.css'
import { describedBy, FieldFrame } from 'onyxia/controls/editors.js'

/** Configuration for an editable or read-only rating. */
export type InputRatingProps = Pick<
  RatingOptions,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'max'
  | 'step'
  | 'deselectable'
  | 'disabled'
  | 'readOnly'
  | 'required'
  | 'name'
  | 'form'
  | 'loop'
  | 'getValueLabel'
> & {
  /** Visible label associated with the rating. */
  label: string
  /** Stable ID for the rating group. */
  id?: string
  /** Help announced with the rating. */
  description?: ReactNode
  /** Error announced with the rating. */
  error?: ReactNode
  /** Extra CSS class on the rating group. */
  className?: string
  /** Replaces the star artwork while retaining the rating controls. */
  renderItem?: (state: RatingItemState) => ReactNode
}

const RatingParts = createParts(rating, {
  root: 'div',
  item: 'span',
  radio: 'button',
  input: 'input',
})

// Heroicons 20px solid star.
function Star() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden
    >
      <path
        fillRule="evenodd"
        d="M10.868 2.884c-.321-.772-1.415-.772-1.736 0l-1.83 4.401l-4.753.381c-.833.067-1.171 1.107-.536 1.651l3.62 3.102l-1.106 4.637c-.194.813.691 1.456 1.405 1.02L10 15.591l4.069 2.485c.713.436 1.598-.207 1.404-1.02l-1.106-4.637l3.62-3.102c.635-.544.297-1.584-.536-1.65l-4.752-.382z"
        clipRule="evenodd"
      />
    </svg>
  )
}

/** A row of stars with keyboard selection and fractional values. */
export function InputRating({
  label,
  id: givenId,
  description,
  error,
  className,
  renderItem,
  max = 5,
  step = 1,
  ...options
}: InputRatingProps) {
  const generated = useId()
  const id = givenId ?? generated
  const count = Number.isInteger(max) && max > 0 ? max : 5
  const increment = Number.isFinite(step) && step > 0 && step <= 1 ? step : 1

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={options.disabled}
    >
      <RatingParts.Root
        {...options}
        id={id}
        max={count}
        step={increment}
        aria-labelledby={options.readOnly ? undefined : `${id}-label`}
        aria-describedby={describedBy(id, description, error)}
        aria-invalid={error != null || undefined}
        className={cx(styles.rating, className)}
      >
        {Array.from({ length: count }, (_, offset) => {
          const index = offset + 1

          return (
            <RatingParts.Item
              key={index}
              index={index}
              className={styles.ratingItem}
            >
              {(state) => (
                <>
                  {renderItem ? (
                    renderItem(state)
                  ) : (
                    <span className={styles.ratingStar} aria-hidden>
                      <Star />
                      <span
                        className={styles.ratingFill}
                        style={{ width: `${state.fill * 100}%` }}
                      >
                        <Star />
                      </span>
                    </span>
                  )}
                  {ratingItemValues(index, increment).map((value) => (
                    <Fragment key={value}>
                      <RatingParts.Radio
                        value={String(value)}
                        className={styles.ratingRadio}
                      />
                      <RatingParts.Input value={String(value)} />
                    </Fragment>
                  ))}
                </>
              )}
            </RatingParts.Item>
          )
        })}
      </RatingParts.Root>
    </FieldFrame>
  )
}
