import { calendar } from '@ui-sdk/core/calendar'
import { addMonths, formatDate, monthGrid, todayDate } from '@ui-sdk/core/date'
import { type ReactNode, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
import styles from './controls.module.css'

/** ISO date strings bounding a selected period, inclusive. */
export type CalendarRange = {
  /** First date, in YYYY-MM-DD form. */
  start: string
  /** Last date, in YYYY-MM-DD form. */
  end: string
}

/** Options for generating and navigating a calendar month. */
export type CalendarOptions = {
  /** Earliest selectable date in YYYY-MM-DD form. */
  min?: string
  /** Latest selectable date in YYYY-MM-DD form. */
  max?: string
  /** Initial month, supplied as a date in YYYY-MM-DD form. */
  initialMonth?: string
  /** Locale for the month, weekday, and day labels. */
  locale?: string
  /** First weekday, from Sunday (0) through Saturday (6). Defaults to Sunday. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  /** Marks individual dates unavailable for selection. */
  isDateDisabled?: (date: string) => boolean
}

/** Builds a local-date month grid and exposes navigation for a custom calendar. */
export function useCalendar({
  initialMonth,
  min,
  max,
  locale,
  weekStartsOn = 0,
  isDateDisabled,
}: CalendarOptions = {}) {
  const current = todayDate()
  const [month, setMonth] = useState(() => {
    const candidate = initialMonth ?? current
    const bounded =
      min && candidate < min ? min : max && candidate > max ? max : candidate

    return `${bounded.slice(0, 7)}-01`
  })

  const monthEnd = addMonths(month, 1)
  const title = formatDate(month, locale, { month: 'long', year: 'numeric' })

  const days = monthGrid(month, { weekStartsOn })
    .flat()
    .map((value) => {
      const outside = value < month || value >= monthEnd

      return {
        value,
        number: Number(value.slice(-2)),
        label: formatDate(value, locale),
        weekday: formatDate(value, locale, { weekday: 'short' }),
        today: value === current,
        outside,
        disabled:
          outside ||
          (min != null && value < min) ||
          (max != null && value > max) ||
          Boolean(isDateDisabled?.(value)),
      }
    })

  const canPrevious = !min || min < month
  const canNext = !max || max >= monthEnd

  function move(offset: -1 | 1) {
    if (offset === -1 ? canPrevious : canNext) {
      setMonth(addMonths(month, offset))
    }
  }

  return {
    month,
    title,
    days,
    move,
    canPrevious,
    canNext,
  }
}

type CalendarDay = ReturnType<typeof useCalendar>['days'][number]

type CalendarPresentation = CalendarOptions & {
  /** Extra CSS class on the calendar root. */
  className?: string
  /** Accessible label for the calendar. */
  label?: string
  /** Renders the content of each selectable day. */
  renderDay?: (day: CalendarDay) => ReactNode
}

type SingleCalendar = {
  /** Selects one date. */
  mode?: 'single'
  /** Controlled date in YYYY-MM-DD form. */
  value?: string | null
  /** Initial uncontrolled date in YYYY-MM-DD form. */
  defaultValue?: string | null
  /** Receives a selected day. */
  onValueChange?: (date: string) => void
}

type RangeCalendar = {
  /** Selects an inclusive range in two steps. */
  mode: 'range'
  /** Controlled completed range. */
  value?: CalendarRange | null
  /** Initial uncontrolled range. */
  defaultValue?: CalendarRange | null
  /** Receives a range when the end is chosen. */
  onValueChange?: (range: CalendarRange) => void
}

/** Calendar layout, date constraints and single or range selection. */
export type CalendarProps = CalendarPresentation &
  (SingleCalendar | RangeCalendar)

export const calendarPartTags = {
  previous: 'button',
  heading: 'span',
  next: 'button',
  grid: 'table',
  weekday: 'th',
  day: 'td',
} as const

const CalendarParts = createParts(calendar, {
  root: 'fieldset',
  ...calendarPartTags,
})

function calendarValue(value: CalendarRange | string | null | undefined) {
  return value && typeof value === 'object' ? [value.start, value.end] : value
}

/**
 * An inline month calendar for picking dates and inclusive ranges.
 *
 * @featured
 */
export function Calendar(props: CalendarProps) {
  return (
    <CalendarParts.Root
      mode={props.mode}
      fixedWeeks
      showOutsideDays={false}
      allowUnavailable
      value={calendarValue(props.value)}
      defaultValue={calendarValue(props.defaultValue)}
      defaultMonth={props.initialMonth?.slice(0, 7)}
      onValueChange={(value) => {
        if (
          props.mode === 'range' &&
          Array.isArray(value) &&
          value.length === 2
        ) {
          props.onValueChange?.({ start: value[0], end: value[1] })
        } else if (props.mode !== 'range' && typeof value === 'string') {
          props.onValueChange?.(value)
        }
      }}
      min={props.min}
      max={props.max}
      unavailable={props.isDateDisabled}
      locale={props.locale}
      weekStartsOn={props.weekStartsOn ?? 0}
      aria-label={props.label ?? 'Calendar'}
      className={cx(styles.calendar, props.className)}
    >
      <CalendarPanel
        parts={CalendarParts}
        locale={props.locale}
        renderDay={props.renderDay}
      />
    </CalendarParts.Root>
  )
}

export function CalendarPanel({
  parts,
  locale,
  renderDay,
}: {
  parts: Omit<typeof CalendarParts, 'Root'>
  locale?: string
  renderDay?: CalendarPresentation['renderDay']
}) {
  return (
    <>
      <div className={styles.calendarHeader}>
        <parts.Previous>Previous month</parts.Previous>
        <parts.Heading>{(state) => state.label}</parts.Heading>
        <parts.Next>Next month</parts.Next>
      </div>
      <parts.Grid className={styles.calendarGrid}>
        {(grid) => (
          <>
            <thead>
              <tr>
                {grid.weekdays.map((weekday, index) => (
                  <parts.Weekday key={weekday} index={index}>
                    {(state) => state.label}
                  </parts.Weekday>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.weeks.map((week) => (
                <tr key={week[0].date}>
                  {week.map((cell) =>
                    cell.hidden ? (
                      <td key={cell.date} />
                    ) : (
                      <parts.Day
                        key={cell.date}
                        value={cell.date}
                        className={styles.calendarDay}
                      >
                        {(state) =>
                          renderDay
                            ? renderDay({
                                value: state.date,
                                number: Number(state.date.slice(-2)),
                                label: formatDate(state.date, locale),
                                weekday: formatDate(state.date, locale, {
                                  weekday: 'short',
                                }),
                                today: state.today,
                                outside: state.outside,
                                disabled: state.disabled,
                              })
                            : state.label
                        }
                      </parts.Day>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </>
        )}
      </parts.Grid>
    </>
  )
}
