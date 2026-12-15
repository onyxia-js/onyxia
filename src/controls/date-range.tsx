import { type ReactNode, useId, useState, useRef } from 'react'
import { cx } from 'onyxia/cx/index.js'
import {
  type CalendarOptions,
  CalendarPanel,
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

/**
 * A themed date range field with a calendar, preset shortcuts, and clearing.
 *
 * @featured
 */
export function DateRangeInput({
  id: givenId,
  label,
  description,
  error,
  value,
  defaultValue,
  onValueChange,
  presets,
  minDays,
  maxDays,
  disabled,
  clearable = true,
  clearLabel = `Clear ${label}`,
  placeholder = 'Choose dates',
  startName,
  endName,
  className,
  renderDay,
  initialMonth,
  min,
  max,
  locale,
  weekStartsOn = 0,
  isDateDisabled,
}: DateRangeInputProps) {
  const generated = useId()
  const id = givenId ?? generated

  const [inner, setInner] = useState(defaultValue)
  const range = value === undefined ? inner : value
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  function commit(next: CalendarRange | null) {
    if (value === undefined) {
      setInner(next)
    }

    setOpen(false)
    trigger.current?.focus()
    onValueChange?.(next)
  }

  function allowed({ start, end }: CalendarRange) {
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

  const format = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', dateStyle: 'medium' })

  return (
    <FieldFrame id={id} label={label} description={description} error={error} disabled={disabled}>
      <fieldset
        disabled={disabled}
        className={cx(styles.select, className)}
        onBlur={(event) => {
          if (!containsFocus(event.currentTarget, event.relatedTarget)) {
            setOpen(false)
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false)
            trigger.current?.focus()
          }
        }}
      >
        <div className={styles.selectActions}>
          <button
            type="button"
            id={id}
            ref={trigger}
            aria-expanded={open}
            disabled={disabled}
            onClick={() => setOpen(!open)}
            className={cx(styles.box, styles.selectTrigger)}
            aria-invalid={error != null || undefined}
            aria-labelledby={id + '-label ' + id + '-summary'}
            aria-describedby={describedBy(id, description, error)}
          >
            <span id={id + '-summary'} data-placeholder={!range || undefined}>
              {range
                ? [range.start, range.end].map((date) => format.format(new Date(date))).join(' – ')
                : placeholder}
            </span>
          </button>
          {clearable && range && !disabled && (
            <button type="button" className={styles.box} onClick={() => commit(null)}>
              {clearLabel}
            </button>
          )}
        </div>
        {startName && (
          <input type="hidden" disabled={disabled} name={startName} value={range?.start ?? ''} />
        )}
        {endName && (
          <input type="hidden" disabled={disabled} name={endName} value={range?.end ?? ''} />
        )}
        {open && !disabled && (
          <div className={styles.selectPanel} aria-label={label}>
            <CalendarPanel
              mode="range"
              value={range ?? null}
              onValueChange={commit}
              {...{
                min,
                max,
                locale,
                weekStartsOn,
                initialMonth,
                isDateDisabled,
                renderDay,
                allowed,
              }}
            />
            {presets?.length ? (
              <div className={styles.datePresets}>
                {presets.map((preset) => (
                  <button
                    type="button"
                    key={preset.label}
                    disabled={!allowed(preset.value)}
                    onClick={() => commit(preset.value)}
                    className={cx(styles.box, styles.toggle)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </fieldset>
    </FieldFrame>
  )
}
