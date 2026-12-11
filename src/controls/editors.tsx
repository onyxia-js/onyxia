import type { JSX } from 'one/jsx-runtime'
import { type ReactNode, useId, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

type FieldFrameProps = {
  id: string
  label?: ReactNode
  description?: ReactNode
  error?: ReactNode
  disabled?: boolean
  className?: string
  classNames?: Partial<
    Record<'field' | 'label' | 'description' | 'error', string>
  >
  unstyled?: boolean
  children: ReactNode
}

export function FieldFrame({
  id,
  label,
  description,
  error,
  disabled,
  className,
  classNames,
  unstyled,
  children,
}: FieldFrameProps) {
  return (
    <div
      className={cx(!unstyled && styles.field, classNames?.field, className)}
      data-disabled={disabled || undefined}
    >
      {label != null && (
        <label htmlFor={id} id={`${id}-label`} className={classNames?.label}>
          {label}
        </label>
      )}
      {children}
      {description != null && (
        <div
          id={`${id}-description`}
          className={cx(!unstyled && styles.help, classNames?.description)}
        >
          {description}
        </div>
      )}
      {error != null && (
        <div
          id={`${id}-error`}
          className={cx(!unstyled && styles.error, classNames?.error)}
        >
          {error}
        </div>
      )}
    </div>
  )
}

export function describedBy(
  id: string,
  description: ReactNode,
  error: ReactNode,
  external?: string,
) {
  return (
    [
      external,
      description != null && `${id}-description`,
      error != null && `${id}-error`,
    ]
      .filter(Boolean)
      .join(' ') || undefined
  )
}

type EditorElement = NonNullable<
  Extract<
    JSX.IntrinsicElements['input']['ref'],
    { current: unknown }
  >['current']
>

export type ControlKeyEvent = Parameters<
  NonNullable<JSX.IntrinsicElements['button']['onKeyDown']>
>[0]

export function containsFocus(
  container: Parameters<
    NonNullable<JSX.IntrinsicElements['div']['onBlur']>
  >[0]['currentTarget'],
  target: EventTarget | null,
) {
  return (
    target != null &&
    'nodeType' in target &&
    container.contains(target as typeof container)
  )
}

export function partClass<State>(
  base: string,
  extra?: string | ((state: State) => string | undefined),
) {
  return typeof extra === 'function'
    ? (state: State) => cx(base, extra(state))
    : cx(base, extra)
}

type EditorFrameProps = {
  /** Visible label associated with the editor. */
  label?: ReactNode
  /** Help associated with the editor. */
  description?: ReactNode
  /** Error shown below the editor and included in its accessible description. */
  error?: ReactNode
  /** Text controlled by the caller. */
  value?: string
  /** Initial text when the editor owns its state. */
  defaultValue?: string
  /** Receives text after a user edit. */
  onValueChange?: (value: string) => void
  /** Extra CSS class on the editable element. */
  className?: string
  /** Classes for the field frame, its messages, the editable element, and the clear action. */
  classNames?: Partial<
    Record<
      'field' | 'label' | 'description' | 'error' | 'input' | 'clear',
      string
    >
  >
}

/** Single-line editor props, including native autocomplete and keyboard hints. */
export type TextInputProps = Omit<
  JSX.IntrinsicElements['input'],
  keyof EditorFrameProps | 'type' | 'onChange' | 'size' | 'children'
> &
  EditorFrameProps & {
    /** Native input type. Use password for secure entry. */
    type?: 'text' | 'password' | 'search' | 'email' | 'url' | 'tel' | 'number'
    /** Adds a clear action for nonempty text. */
    clearable?: boolean
    /** Accessible name of the clear action. */
    clearLabel?: string
  }

/** Multiline editor props, including native rows and length limits. */
export type TextAreaProps = Omit<
  JSX.IntrinsicElements['textarea'],
  keyof EditorFrameProps | 'onChange' | 'children'
> &
  EditorFrameProps

/**
 * A themed single-line editor with native editing and secure entry.
 *
 * @featured
 */
export function TextInput({
  id,
  label,
  description,
  error,
  disabled,
  className,
  value,
  defaultValue = '',
  onValueChange,
  clearable = false,
  clearLabel = 'Clear text',
  classNames,
  type = 'text',
  ref,
  ...props
}: TextInputProps) {
  const generated = useId()
  const editorId = id ?? generated
  const editor = useRef<EditorElement>(null)
  const [inner, setInner] = useState(defaultValue)
  const current = value ?? inner
  const change = (next: string) => {
    if (value === undefined) {
      setInner(next)
    }

    onValueChange?.(next)
  }

  return (
    <FieldFrame
      id={editorId}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      classNames={classNames}
    >
      <div className={styles.editorFrame}>
        <input
          {...props}
          ref={
            clearable
              ? (node) => {
                  editor.current = node
                  if (typeof ref === 'function') {
                    return ref(node)
                  }

                  if (ref) {
                    ref.current = node
                  }
                }
              : ref
          }
          id={editorId}
          className={cx(
            styles.box,
            styles.editor,
            className,
            classNames?.input,
          )}
          disabled={disabled}
          type={type}
          value={clearable || value !== undefined ? current : undefined}
          defaultValue={
            clearable || value !== undefined ? undefined : defaultValue
          }
          aria-invalid={error != null || props['aria-invalid']}
          aria-describedby={describedBy(
            editorId,
            description,
            error,
            props['aria-describedby'],
          )}
          onChange={(event) => change(event.currentTarget.value)}
        />
        {clearable && current && !disabled && !props.readOnly && (
          <button
            type="button"
            className={cx(styles.clear, classNames?.clear)}
            aria-label={clearLabel}
            onClick={() => {
              editor.current?.focus()
              change('')
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path d="M18 6l-12 12M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </FieldFrame>
  )
}

/**
 * A search editor with the same frame, labeling and clearing behavior.
 *
 * @featured
 */
export function SearchInput(props: Omit<TextInputProps, 'type'>) {
  return <TextInput clearable {...props} type="search" />
}

/**
 * A themed multiline editor with native input methods and selection.
 *
 * @featured
 */
export function TextArea({
  id,
  label,
  description,
  error,
  disabled,
  className,
  value,
  defaultValue,
  onValueChange,
  classNames,
  rows = 3,
  ...props
}: TextAreaProps) {
  const generated = useId()
  const editorId = id ?? generated

  return (
    <FieldFrame
      id={editorId}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      classNames={classNames}
    >
      <textarea
        {...props}
        id={editorId}
        className={cx(
          styles.box,
          styles.textarea,
          className,
          classNames?.input,
        )}
        disabled={disabled}
        rows={rows}
        style={{ height: rows * 22 + 18, ...props.style }}
        value={value}
        defaultValue={value === undefined ? defaultValue : undefined}
        aria-invalid={error != null || props['aria-invalid']}
        aria-describedby={describedBy(
          editorId,
          description,
          error,
          props['aria-describedby'],
        )}
        onChange={(event) => onValueChange?.(event.currentTarget.value)}
      />
    </FieldFrame>
  )
}

/** An editable number with the editor's native keyboard, bounds and step attributes. */
export type NumberInputProps = Omit<
  TextInputProps,
  'type' | 'onValueChange' | 'value' | 'defaultValue' | 'clearable'
> & {
  /** Controlled numeric value, or null for an empty editor. */
  value?: number | null
  /** Initial uncontrolled number. */
  defaultValue?: number
  /** Receives a finite number or null when the editor is empty or incomplete. */
  onValueChange?: (value: number | null) => void
}

/**
 * A numeric input with shared chrome and a native editing surface.
 *
 * @featured
 */
export function NumberInput({
  value,
  defaultValue,
  inputMode = 'decimal',
  onValueChange,
  ...props
}: NumberInputProps) {
  return (
    <TextInput
      {...props}
      type="number"
      inputMode={inputMode}
      value={
        value === undefined ? undefined : value === null ? '' : String(value)
      }
      defaultValue={
        defaultValue === undefined ? undefined : String(defaultValue)
      }
      onValueChange={(text) => {
        const parsed = text.trim() === '' ? NaN : Number(text)

        onValueChange?.(Number.isFinite(parsed) ? parsed : null)
      }}
    />
  )
}
