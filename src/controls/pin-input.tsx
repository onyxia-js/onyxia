import { Rounded } from 'onyxia/polish/corners.js'
import * as One from 'one'
import { useFormReset } from 'onyxia/controls/form-reset.js'
import type { JSX } from 'one/jsx'
import { useState, useRef, type ReactNode, useId } from 'react'

import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { describedBy, FieldFrame } from 'onyxia/controls/editors.js'

/** Configuration for a fixed-length code field backed by one native input. */
export type PinInputProps = Pick<
  JSX.IntrinsicElements['input'],
  | 'value'
  | 'defaultValue'
  | 'inputMode'
  | 'autoComplete'
  | 'disabled'
  | 'readOnly'
  | 'required'
  | 'name'
  | 'form'
> & {
  /** Accept changes that match this expression, or an empty input. */
  pattern?: RegExp | string
  /** Receives each accepted code change. */
  onValueChange?: (value: string) => void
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

/** Drive a custom code layout with masked slots and one native input for typing, paste and autofill. */
export function usePinInput({
  length = 6,
  secure,
  onComplete,
  ...options
}: Omit<PinInputProps, 'label' | 'description' | 'error' | 'renderSlot' | 'className'> = {}) {
  const maxLength = Number.isInteger(length) && length > 0 ? length : 6

  const { value, defaultValue, onValueChange, pattern, ...input } = options
  const [inner, setInner] = useState(String(defaultValue ?? ''))
  const [focused, setFocused] = useState(false)
  const current = String(value ?? inner)

  const ref = useRef<HTMLInputElement>(null)

  useFormReset(ref, value === undefined ? () => setInner(String(defaultValue ?? '')) : undefined)

  const activeIndex = focused && !input.disabled ? Math.min(current.length, maxLength - 1) : null
  const slots = Array.from({ length: maxLength }, (_, index) => ({
    char: current[index] ? (secure ? '•' : current[index]) : null,
    active: index === activeIndex,
  }))

  function focus() {
    if (!input.disabled) {
      ref.current?.focus()
    }
  }

  const inputProps = {
    inputMode: 'numeric',
    autoComplete: 'one-time-code',
    ...input,
    ref,
    type: secure ? 'password' : 'text',
    maxLength,
    minLength: maxLength,
    // Browser minLength only checks user edits, so check prefilled codes too.
    ...(One.platform === 'web' ? { pattern: `.{${maxLength}}` } : {}),
    name: current && current.length !== maxLength ? undefined : input.name,
    value: current,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
    onChange: (event: { currentTarget: { value: string } }) => {
      if (input.disabled || input.readOnly) {
        return
      }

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
    },
  } satisfies JSX.IntrinsicElements['input']

  return { slots, focused: focused && !input.disabled, focus, inputProps }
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
  className,
  renderSlot,
  ...options
}: PinInputProps) {
  const generated = useId()
  const id = givenId ?? generated
  const pin = usePinInput({ ...options, id })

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
          {pin.slots.map(({ char, active }, index) => (
            <Rounded.span
              key={index}
              data-active={active || undefined}
              data-disabled={options.disabled || undefined}
              className={cx(styles.box, styles.pinSlot)}
            >
              {renderSlot ? renderSlot(char, index) : char}
            </Rounded.span>
          ))}
        </div>
        <input
          {...pin.inputProps}
          aria-invalid={error != null || undefined}
          aria-describedby={describedBy(id, description, error)}
          className={styles.pinEditor}
        />
      </div>
    </FieldFrame>
  )
}
