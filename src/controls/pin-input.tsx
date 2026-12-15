import type { JSX } from 'one/jsx'
import { useState } from 'react'

type OTPInputOptions = JSX.IntrinsicElements['input'] & {
  pattern?: RegExp | string
  onValueChange?: (value: string) => void
}

import { type ReactNode, useId } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { describedBy, FieldFrame } from 'onyxia/controls/editors.js'

/** Configuration for a fixed-length code field backed by one native input. */
export type PinInputProps = Pick<
  OTPInputOptions,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'pattern'
  | 'inputMode'
  | 'autoComplete'
  | 'disabled'
  | 'readOnly'
  | 'required'
  | 'name'
  | 'form'
> & {
  /** Visible name associated with the input. */
  label: string
  /** Stable ID of the native input. */
  id?: string
  /** Instructions associated with the input. */
  description?: ReactNode
  /** Error displayed and announced with the field. */
  error?: ReactNode
  /** Positive integer for the number of characters. Defaults to six. */
  length?: number
  /** Masks the entered code in the slots and the input. */
  secure?: boolean
  /** Receives a complete code after a change fills all the slots. */
  onComplete?: (value: string) => void
  /** Extra CSS class around the slots and input. */
  className?: string
  /** Replaces the visible contents of a slot. The character is masked in secure mode. */
  renderSlot?: (char: string | null, index: number) => ReactNode
}

/**
 * Enters a short verification code or PIN with paste and autofill support.
 *
 * @featured
 */
export function PinInput({
  label,
  id: givenId,
  description,
  error,
  length = 6,
  secure,
  onComplete,
  className,
  renderSlot,
  ...options
}: PinInputProps) {
  const generated = useId()
  const id = givenId ?? generated
  const maxLength = Number.isInteger(length) && length > 0 ? length : 6

  const { value, defaultValue, onValueChange, pattern, ...input } = options
  const [inner, setInner] = useState(String(defaultValue ?? ''))
  const [focused, setFocused] = useState(false)
  const current = String(value ?? inner)

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={options.disabled}
    >
      <div className={cx(styles.pin, className)}>
        <div aria-hidden className={styles.pinSlots}>
          {Array.from({ length: maxLength }, (_, index) => {
            const char = current[index] ? (secure ? '•' : current[index]) : null

            return (
              <span
                key={index}
                data-active={
                  (focused && index === Math.min(current.length, maxLength - 1)) || undefined
                }
                data-disabled={options.disabled || undefined}
                className={cx(styles.box, styles.pinSlot)}
              >
                {renderSlot ? renderSlot(char, index) : char}
              </span>
            )
          })}
        </div>
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          {...input}
          id={id}
          aria-invalid={error != null || undefined}
          aria-describedby={describedBy(id, description, error)}
          className={styles.pinEditor}
          type={secure ? 'password' : 'text'}
          maxLength={maxLength}
          value={current}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => {
            const next = event.currentTarget.value.slice(0, maxLength)

            if (next === current || (next && pattern && !new RegExp(pattern).test(next))) {
              return
            }

            if (value === undefined) {
              setInner(next)
            }

            onValueChange?.(next)
            if (next.length === maxLength) {
              onComplete?.(next)
            }
          }}
        />
      </div>
    </FieldFrame>
  )
}
