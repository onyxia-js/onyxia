import { type OTPInputOptions, otpInput } from '@ui-sdk/core/otp-input'
import { type ReactNode, useId } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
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

const PinParts = createParts(otpInput, {
  root: 'div',
  control: 'input',
  group: 'div',
  slot: 'span',
})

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

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={options.disabled}
    >
      <PinParts.Root
        {...options}
        maxLength={maxLength}
        onValueCommit={onComplete}
        className={cx(styles.pin, className)}
      >
        <PinParts.Group className={styles.pinSlots}>
          {Array.from({ length: maxLength }, (_, index) => (
            <PinParts.Slot
              key={index}
              index={index}
              className={cx(styles.box, styles.pinSlot)}
            >
              {({ char }) => {
                const display = secure && char ? '•' : char

                return renderSlot ? renderSlot(display, index) : display
              }}
            </PinParts.Slot>
          ))}
        </PinParts.Group>
        <PinParts.Control
          id={id}
          aria-invalid={error != null || undefined}
          aria-describedby={describedBy(id, description, error)}
          render={(props, state) => (
            <input
              {...props}
              value={undefined}
              defaultValue={state.value}
              type={secure ? 'password' : 'text'}
            />
          )}
        />
      </PinParts.Root>
    </FieldFrame>
  )
}
