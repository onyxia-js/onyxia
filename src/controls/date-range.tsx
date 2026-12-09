import { formatDateRange } from '@ui-sdk/core/date'
import { datePicker } from '@ui-sdk/core/date-picker'
import { type ReactNode, useId } from 'react'
import { createParts } from '../ui-sdk/index'
import {
  type CalendarOptions,
  CalendarPanel,
  type CalendarProps,
  type CalendarRange,
  calendarPartTags,
} from './calendar'

import styles from './controls.module.css'
import { classNames, describedBy, FieldFrame } from './editors'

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

const DateRangeParts = createParts(datePicker, {
  root: 'fieldset',
  trigger: 'button',
  content: 'div',
  clear: 'button',
  preset: 'button',
  'hidden-input': 'input',
  ...calendarPartTags,
})

function tuple(
  value: CalendarRange | null | undefined,
): [string, string] | null | undefined {
  return value ? [value.start, value.end] : value
}

/** A themed date range field with a calendar, preset shortcuts, and clearing. */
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

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
    >
      <DateRangeParts.Root
        className={classNames(styles['ox-control-select'], className)}
        mode="range"
        fixedWeeks
        showOutsideDays={false}
        value={tuple(value)}
        defaultValue={tuple(defaultValue)}
        onValueChange={(next) => {
          if (Array.isArray(next)) {
            onValueChange?.({ start: next[0], end: next[1] })
          } else if (next === null) {
            onValueChange?.(null)
          }
        }}
        defaultMonth={initialMonth?.slice(0, 7)}
        min={min}
        max={max}
        minDays={minDays}
        maxDays={maxDays}
        unavailable={isDateDisabled}
        disabled={disabled}
        startName={startName}
        endName={endName}
        locale={locale}
        weekStartsOn={weekStartsOn}
      >
        {(state) => (
          <>
            <div className={styles['ox-control-select-actions']}>
              <DateRangeParts.Trigger
                id={id}
                className={classNames(
                  styles['ox-control-box'],
                  styles['ox-control-select-trigger'],
                )}
                aria-invalid={error != null || undefined}
                aria-labelledby={`${id}-label ${id}-summary`}
                aria-describedby={describedBy(id, description, error)}
              >
                <span
                  id={`${id}-summary`}
                  data-placeholder={!state.value || undefined}
                >
                  {Array.isArray(state.value)
                    ? formatDateRange(state.value[0], state.value[1], locale)
                    : placeholder}
                </span>
              </DateRangeParts.Trigger>
              {clearable && state.value && !disabled && (
                <DateRangeParts.Clear className={styles['ox-control-box']}>
                  {clearLabel}
                </DateRangeParts.Clear>
              )}
            </div>
            {startName && <DateRangeParts.HiddenInput />}
            {endName && <DateRangeParts.HiddenInput end />}
            <DateRangeParts.Content
              className={styles['ox-control-select-panel']}
              aria-label={label}
            >
              <CalendarPanel
                parts={DateRangeParts}
                locale={locale}
                renderDay={renderDay}
              />
              {presets?.length ? (
                <div className={styles['ox-control-date-presets']}>
                  {presets.map((preset) => (
                    <DateRangeParts.Preset
                      key={preset.label}
                      value={[preset.value.start, preset.value.end]}
                      className={classNames(
                        styles['ox-control-box'],
                        styles['ox-control-toggle'],
                      )}
                    >
                      {preset.label}
                    </DateRangeParts.Preset>
                  ))}
                </div>
              ) : null}
            </DateRangeParts.Content>
          </>
        )}
      </DateRangeParts.Root>
    </FieldFrame>
  )
}
