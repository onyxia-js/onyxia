import { Rounded } from 'onyxia/polish/corners.js'
import { type ReactNode, useId, useState, useRef, useEffect } from 'react'
import { cx } from 'onyxia/cx/index.js'
import {
  type CalendarOptions,
  Calendar,
  type CalendarProps,
  type CalendarRange,
} from 'onyxia/controls/calendar.js'

import styles from './controls.module.css'
import { containsFocus, describedBy, FieldFrame } from 'onyxia/controls/editors.js'

/** A named shortcut to a complete inclusive date range. */
export type DateRangePreset = {
  /** Visible preset name. */
  label: string
  /** Inclusive bounds selected by the preset. */
  value: CalendarRange
}

/** Configuration for a date range field with an anchored calendar. */
export type DateRangeInputProps = CalendarOptions & {
  /** Visible label for the field. */
  label: string
  /** Stable ID for the trigger. */
  id?: string
  /** Field instructions announced with the trigger. */
  description?: ReactNode
  /** Error announced with the trigger and shown under it. */
  error?: ReactNode
  /** Controlled range. Pass null for an empty field. */
  value?: CalendarRange | null
  /** Initial range when the field owns its state. */
  defaultValue?: CalendarRange | null
  /** Receives the complete selected range or null on clear. */
  onValueChange?: (range: CalendarRange | null) => void
  /** Presets shown below the calendar. Unavailable presets are disabled. */
  presets?: readonly DateRangePreset[]
  /** Shortest selectable range, counting both endpoints. */
  minDays?: number
  /** Longest selectable range, counting both endpoints. */
  maxDays?: number
  /** Disables the field and its form values. */
  disabled?: boolean
  /** Shows a clear button when a range is selected. Defaults to true. */
  clearable?: boolean
  /** Accessible text of the clear button. Defaults to “Clear” and the field label. */
  clearLabel?: string
  /** Shown while the range is empty. */
  placeholder?: string
  /** Form name for the start date. */
  startName?: string
  /** Form name for the end date. */
  endName?: string
  /** Extra styling on the control and its popup anchor. */
  className?: string
  /** Renders each calendar day with app-owned content. */
  renderDay?: CalendarProps['renderDay']
}

function validDay(value: string) {
  const day = new Date(value)

  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(day.getTime()) &&
    day.toISOString().slice(0, 10) === value
  )
}

/** Manage a range field and share selection constraints between presets and Calendar. */
export function useDateRangeInput({
  value,
  defaultValue = null,
  onValueChange,
  presets = [],
  minDays,
  maxDays,
  disabled = false,
  clearable = true,
  initialMonth,
  min,
  max,
  locale,
  weekStartsOn,
  isDateDisabled,
}: CalendarOptions &
  Pick<
    DateRangeInputProps,
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'presets'
    | 'minDays'
    | 'maxDays'
    | 'disabled'
    | 'clearable'
  > = {}) {
  const [inner, setInner] = useState(defaultValue)
  const range = value === undefined ? inner : value
  const [expanded, setExpanded] = useState(false)
  const open = expanded && !disabled
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (disabled) {
      setExpanded(false)
    }
  }, [disabled])

  function toggle() {
    if (!disabled) {
      setExpanded(!open)
    }
  }

  function close() {
    setExpanded(false)
    trigger.current?.focus()
  }

  function allowed({ start, end }: CalendarRange) {
    if (disabled || !validDay(start) || !validDay(end) || end < start) {
      return false
    }

    const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1

    return (
      days >= (minDays ?? 1) &&
      days <= (maxDays ?? Infinity) &&
      (!min || start >= min) &&
      (!max || end <= max) &&
      !isDateDisabled?.(start) &&
      !isDateDisabled?.(end)
    )
  }

  const canClear = !!range && clearable && !disabled
  function commit(next: CalendarRange | null) {
    if (value === undefined) {
      setInner(next)
    }

    close()
    onValueChange?.(next)
  }

  function select(next: CalendarRange) {
    if (allowed(next)) {
      commit(next)
    }
  }

  function clear() {
    if (canClear) {
      commit(null)
    }
  }

  const format = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', dateStyle: 'medium' })
  const summary =
    range && validDay(range.start) && validDay(range.end)
      ? [range.start, range.end].map((date) => format.format(new Date(date))).join(' – ')
      : ''

  const calendarProps = {
    mode: 'range' as const,
    value: range,
    onValueChange: select,
    isRangeAllowed: allowed,
    min,
    max,
    locale,
    weekStartsOn,
    initialMonth,
    isDateDisabled,
  }

  return {
    rootProps: {
      onBlur: (event) => {
        if (!containsFocus(event.currentTarget, event.relatedTarget)) {
          setExpanded(false)
        }
      },
      onKeyDown: (event) => {
        if (event.key === 'Escape') {
          close()
        }
      },
    } satisfies import('react').JSX.IntrinsicElements['fieldset'],
    triggerProps: {
      type: 'button',
      ref: trigger,
      'aria-expanded': open,
      disabled,
      onClick: toggle,
    } satisfies import('react').JSX.IntrinsicElements['button'],
    range,
    summary,
    open,
    toggle,
    close,
    trigger,
    select,
    allowed,
    canClear,
    clear,
    dismiss: () => setExpanded(false),
    calendarProps,
    presets: presets.map((preset) => ({ ...preset, disabled: !allowed(preset.value) })),
  }
}

/**
 * A themed date range field with a calendar, preset shortcuts, and clearing.
 *
 * @featured
 */
export function DateRangeInput(props: DateRangeInputProps) {
  const {
    id: givenId,
    label,
    description,
    error,
    disabled,
    clearLabel = `Clear ${label}`,
    placeholder = 'Choose dates',
    startName,
    endName,
    className,
    renderDay,
  } = props

  const generated = useId()
  const id = givenId ?? generated
  const field = useDateRangeInput(props)
  const { range, open } = field

  return (
    <FieldFrame id={id} label={label} description={description} error={error} disabled={disabled}>
      <fieldset disabled={disabled} className={cx(styles.select, className)} {...field.rootProps}>
        <div className={styles.selectActions}>
          <Rounded.button
            id={id}
            {...field.triggerProps}
            className={cx(styles.box, styles.selectTrigger)}
            aria-invalid={error != null || undefined}
            aria-labelledby={id + '-label ' + id + '-summary'}
            aria-describedby={describedBy(id, description, error)}
          >
            <span id={id + '-summary'} data-placeholder={!range || undefined}>
              {field.summary || placeholder}
            </span>
          </Rounded.button>
          {field.canClear && (
            <Rounded.button type="button" className={styles.box} onClick={field.clear}>
              {clearLabel}
            </Rounded.button>
          )}
        </div>
        {startName && (
          <input type="hidden" disabled={disabled} name={startName} value={range?.start ?? ''} />
        )}
        {endName && (
          <input type="hidden" disabled={disabled} name={endName} value={range?.end ?? ''} />
        )}
        {open && (
          <Rounded.div className={styles.selectPanel} aria-label={label}>
            <Calendar {...field.calendarProps} renderDay={renderDay} />
            {field.presets.length ? (
              <div className={styles.datePresets}>
                {field.presets.map((preset) => (
                  <Rounded.button
                    type="button"
                    key={preset.label}
                    disabled={preset.disabled}
                    onClick={() => field.select(preset.value)}
                    className={cx(styles.box, styles.toggle)}
                  >
                    {preset.label}
                  </Rounded.button>
                ))}
              </div>
            ) : null}
          </Rounded.div>
        )}
      </fieldset>
    </FieldFrame>
  )
}
