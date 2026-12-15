type RatingItemState = {
  index: number
  /** Controlled value. */
  value: number
  fill: number
  active: boolean
  /** Prevents user interaction. */
  disabled: boolean
  /** Prevents changes while displaying the value. */
  readOnly: boolean
}

import { useState, useRef, type ReactNode, useId } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { describedBy, FieldFrame } from 'onyxia/controls/editors.js'

/** Configuration for an editable or read-only rating. */
export type InputRatingProps = {
  /** Controlled value. */
  value?: number | null
  /** Initial value when uncontrolled. */
  defaultValue?: number | null
  /** Receives the next value. */
  onValueChange?: (value: number | null) => void
  /** Upper bound. */
  max?: number
  /** Increment between selectable scores. */
  step?: number
  /** Allows selecting the current score again to clear it. */
  deselectable?: boolean
  /** Prevents user interaction. */
  disabled?: boolean
  /** Prevents changes while displaying the value. */
  readOnly?: boolean
  /** Marks the control as required. */
  required?: boolean
  /** Field name used in form submission. */
  name?: string
  /** ID of the associated form. */
  form?: string
  /** Wraps keyboard navigation at the ends. */
  loop?: boolean
  /** Formats the accessible value. */
  getValueLabel?: (score: number, max: number) => string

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

// Heroicons 20px solid star.
function Star() {
  return (
    <svg width="24" height="24" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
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

  const [inner, setInner] = useState(options.defaultValue ?? null)
  const score = options.value === undefined ? inner : options.value
  const [preview, setPreview] = useState<number>()
  const buttons = useRef(new Map<number, HTMLButtonElement>())
  const steps = Array.from({ length: Math.ceil(count / increment) }, (_, i) =>
    Math.min(count, Number(((i + 1) * increment).toFixed(8))),
  )

  const labelFor = (n: number) =>
    options.getValueLabel?.(n, count) ?? n + (n === 1 ? ' star' : ' stars')

  function select(n: number | null) {
    if (options.disabled || options.readOnly) {
      return
    }

    if (options.value === undefined) {
      setInner(n)
    }

    options.onValueChange?.(n)
  }

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={options.disabled}
    >
      <div
        id={id}
        role={options.readOnly ? 'img' : 'radiogroup'}
        aria-label={options.readOnly ? labelFor(score ?? 0) : label}
        aria-required={options.required}
        aria-describedby={describedBy(id, description, error)}
        aria-invalid={error != null || undefined}
        data-disabled={options.disabled || undefined}
        className={cx(styles.rating, className)}
        onMouseLeave={() => setPreview(undefined)}
      >
        {Array.from({ length: count }, (_, offset) => {
          const index = offset + 1
          const fill = Math.min(1, Math.max(0, (preview ?? score ?? 0) - offset))
          const state = {
            fill,
            index,
            value: score ?? 0,
            disabled: !!options.disabled,
            readOnly: !!options.readOnly,
            active: fill > 0,
          }

          const values = steps.filter((n) => n > offset && n <= index)

          return (
            <span key={index} className={styles.ratingItem}>
              {renderItem ? (
                renderItem(state)
              ) : (
                <span className={styles.ratingStar} aria-hidden>
                  <Star />
                  <span className={styles.ratingFill} style={{ width: `${state.fill * 100}%` }}>
                    <Star />
                  </span>
                </span>
              )}

              {!options.readOnly &&
                values.map((n, i) => (
                  <button
                    key={n}
                    ref={(el) => {
                      if (el) {
                        buttons.current.set(n, el)
                      } else {
                        buttons.current.delete(n)
                      }
                    }}
                    type="button"
                    role="radio"
                    aria-label={labelFor(n)}
                    aria-checked={score === n}
                    disabled={options.disabled}
                    tabIndex={(steps.includes(score ?? 0) ? score === n : n === steps[0]) ? 0 : -1}
                    className={styles.ratingRadio}
                    style={{
                      left: (i * 100) / values.length + '%',
                      width: 100 / values.length + '%',
                    }}
                    onMouseEnter={() => {
                      if (!options.disabled) {
                        setPreview(n)
                      }
                    }}
                    onClick={() => {
                      setPreview(undefined)
                      select(options.deselectable && score === n ? null : n)
                    }}
                    onKeyDown={(event) => {
                      const delta = ['ArrowLeft', 'ArrowDown'].includes(event.key)
                        ? -1
                        : ['ArrowRight', 'ArrowUp'].includes(event.key)
                          ? 1
                          : 0

                      if (!delta) {
                        return
                      }

                      event.preventDefault()

                      const pos = steps.indexOf(n) + delta
                      const next =
                        steps[options.loop === false ? pos : (pos + steps.length) % steps.length]

                      if (next !== undefined) {
                        select(next)
                        buttons.current.get(next)?.focus()
                      }
                    }}
                  />
                ))}
            </span>
          )
        })}
        {options.name && (
          <input
            type="hidden"
            name={options.name}
            form={options.form}
            disabled={options.disabled}
            value={score ?? ''}
          />
        )}
      </div>
    </FieldFrame>
  )
}
