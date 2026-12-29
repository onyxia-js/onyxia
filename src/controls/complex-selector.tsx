import { Rounded } from 'onyxia/polish/corners.js'
import type { Popover as SelectorParts } from 'one/ui'
import type { ComponentProps } from 'react'

type PopoverOptions = ComponentProps<typeof SelectorParts.Root>
type PopoverContentProps = ComponentProps<typeof SelectorParts.Popup>

import { type ReactNode, useId, useRef, useState } from 'react'

import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { containsFocus, describedBy, FieldFrame } from 'onyxia/controls/editors.js'

/** State and actions passed to an app-owned picker surface. */
export type ComplexSelectorContext<Value> = {
  /** Current selection, including a candidate while it is being saved. */
  value: Value | null
  /** Whether the panel is open. */
  open: boolean
  /** Whether a change action is pending. */
  pending: boolean
  /** Selects a value or clears the selection with null. */
  select: (value: Value | null) => Promise<boolean>
  /** Closes the surface. */
  close: () => void
}

/** A field backed by a caller-rendered popover. */
export type ComplexSelectorProps<Value> = Pick<PopoverOptions, 'open' | 'onOpenChange'> &
  Pick<PopoverContentProps, 'side' | 'align'> & {
    /** Visible label for the picker. */
    label: string
    /** Stable ID for the trigger. */
    id?: string
    /** Field instructions. */
    description?: ReactNode
    /** Field error. */
    error?: ReactNode
    /** Controlled selection. Use null for an empty value. */
    value?: Value | null
    /** Initial selection when uncontrolled. */
    defaultValue?: Value | null
    /** Receives an accepted selection. */
    onValueChange?: (value: Value | null) => void
    /** Saves a candidate selection before it is committed. */
    changeAction?: (value: Value | null) => void | Promise<void>
    /** Receives a rejected change action. */
    onChangeError?: (error: unknown) => void
    /** Prevents opening or changing the selection. */
    disabled?: boolean
    /** Closes the picker after an accepted selection. Defaults to true. */
    closeOnSelect?: boolean
    /** Trigger content before a selection is available. */
    placeholder?: ReactNode
    /** Renders the selected value in the trigger. */
    renderValue: (value: Value) => ReactNode
    /** Renders the app-owned picker. */
    children: (context: ComplexSelectorContext<Value>) => ReactNode
    /** Extra CSS class on the field root. */
    className?: string
    /** Extra CSS class for the popup. */
    contentClassName?: string
  }

/** Opens a themed field with app-owned selection controls. */
export function ComplexSelector<Value>({
  label,
  id: givenId,
  description,
  error,
  value,
  defaultValue = null,
  onValueChange,
  changeAction,
  onChangeError,
  disabled,
  closeOnSelect = true,
  placeholder = 'Choose an option',
  renderValue,
  children,
  className,
  contentClassName,
  open,
  onOpenChange,
  side = 'bottom',
  align = 'start',
}: ComplexSelectorProps<Value>) {
  const generated = useId()
  const id = givenId ?? generated
  const [inner, setInner] = useState(defaultValue)
  const [expanded, setExpanded] = useState(false)
  const [candidate, setCandidate] = useState<{ value: Value | null }>()
  const inFlight = useRef(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const selected = candidate ? candidate.value : value === undefined ? inner : value

  const actualOpen = !disabled && (open ?? expanded)

  function close() {
    toggle(false)
    trigger.current?.focus()
  }

  function toggle(next: boolean) {
    let canceled = false

    onOpenChange?.(next, {
      reason: next ? 'trigger-press' : 'close-press',
      event: undefined,
      cancel() {
        canceled = true
      },
      get canceled() {
        return canceled
      },
    })

    if (!canceled) {
      setExpanded(next)
    }
  }

  async function select(next: Value | null) {
    if (disabled || inFlight.current) {
      return false
    }

    if (changeAction) {
      inFlight.current = true
      setCandidate({ value: next })
      try {
        await changeAction(next)
      } catch (error) {
        onChangeError?.(error)
        return false
      } finally {
        setCandidate(undefined)
        inFlight.current = false
      }
    }

    if (value === undefined) {
      setInner(next)
    }

    onValueChange?.(next)
    if (closeOnSelect) {
      close()
    }

    return true
  }

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      className={className}
    >
      <div
        className={cx(styles.select, styles.selectActions)}
        onBlur={(event) => {
          if (actualOpen && !containsFocus(event.currentTarget, event.relatedTarget)) {
            toggle(false)
          }
        }}
        onKeyDown={(event) => {
          if (actualOpen && event.key === 'Escape') {
            event.preventDefault()
            close()
          }
        }}
      >
        <Rounded.button
          type="button"
          ref={trigger}
          aria-haspopup="dialog"
          aria-expanded={actualOpen}
          onClick={() => toggle(!actualOpen)}
          id={id}
          disabled={disabled}
          aria-labelledby={`${id}-label ${id}-summary`}
          aria-describedby={describedBy(id, description, error)}
          aria-invalid={error != null || undefined}
          aria-busy={candidate != null || undefined}
          className={cx(styles.box, styles.selectTrigger)}
        >
          <span id={`${id}-summary`} data-placeholder={selected === null || undefined}>
            {selected === null ? placeholder : renderValue(selected)}
          </span>
        </Rounded.button>
        {actualOpen && (
          <Rounded.div
            role="dialog"
            aria-label={label}
            data-side={side}
            data-align={align}
            className={cx(styles.surface, styles.selectPanel, contentClassName)}
          >
            <h2 className={styles.surfaceTitle}>{label}</h2>
            {children({
              value: selected,
              open: actualOpen,
              pending: candidate != null,
              select,
              close,
            })}
          </Rounded.div>
        )}
      </div>
    </FieldFrame>
  )
}
