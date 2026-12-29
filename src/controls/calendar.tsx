import { Rounded } from 'onyxia/polish/corners.js'
import { cx } from 'onyxia/cx/index.js'
import { useRef, useLayoutEffect } from 'react'
import { type ReactNode, useState } from 'react'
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

function today() {
  const date = new Date()

  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function dayDate(date: string) {
  return new Date(`${date}T00:00:00Z`)
}

function isoDay(date: Date) {
  return date.toISOString().slice(0, 10)
}

function changeMonth(month: string, offset: number) {
  const date = dayDate(month)

  date.setUTCMonth(date.getUTCMonth() + offset)

  return isoDay(date)
}

/** Builds a local-date month grid and exposes navigation for a custom calendar. */
function useMonth({
  initialMonth,
  min,
  max,
  locale,
  weekStartsOn = 0,
  isDateDisabled,
}: CalendarOptions = {}) {
  const current = today()
  const [month, setMonth] = useState(() => {
    const candidate = initialMonth ?? current
    const bounded = min && candidate < min ? min : max && candidate > max ? max : candidate

    return `${bounded.slice(0, 7)}-01`
  })

  const monthDate = dayDate(month)
  const monthEnd = changeMonth(month, 1)
  const firstDay = dayDate(month)

  firstDay.setUTCDate(1 - ((monthDate.getUTCDay() + 7 - weekStartsOn) % 7))

  const weekdayFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    timeZone: 'UTC',
  })

  const dayFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeZone: 'UTC',
  })

  const monthFormat = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstDay)

    date.setUTCDate(date.getUTCDate() + index)

    const value = isoDay(date)
    const outside = value < month || value >= monthEnd

    return {
      value,
      number: date.getUTCDate(),
      label: dayFormat.format(date),
      weekday: weekdayFormat.format(date),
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
      setMonth(changeMonth(month, offset))
    }
  }

  return {
    month,
    title: monthFormat.format(monthDate),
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
  /** Return false to prevent selection of a completed range. */
  isRangeAllowed?: (range: CalendarRange) => boolean
  /** Controlled completed range. */
  value?: CalendarRange | null
  /** Initial uncontrolled range. */
  defaultValue?: CalendarRange | null
  /** Receives a range when the end is chosen. */
  onValueChange?: (range: CalendarRange) => void
}

/** Calendar layout, date constraints and single or range selection. */
export type CalendarProps = CalendarPresentation & (SingleCalendar | RangeCalendar)

/** Manage month navigation, range selection and keyboard focus for a custom calendar. */
export function useCalendar(props: CalendarOptions & (SingleCalendar | RangeCalendar) = {}) {
  const [cursor, setCursor] = useState<string>()
  const pending = useRef(false)
  const focus = useRef<HTMLButtonElement>(null)
  const [selection, setSelection] = useState(props.defaultValue ?? null)
  const [anchor, setAnchor] = useState<string>()
  const selected = props.value === undefined ? selection : props.value
  const calendar = useMonth({
    ...props,
    initialMonth: props.initialMonth ?? (typeof selected === 'string' ? selected : selected?.start),
  })

  const enabled = calendar.days.filter((d) => !d.disabled)
  const current =
    enabled.find((d) => d.value === cursor) ??
    enabled.find(
      (d) => d.value === (anchor ?? (typeof selected === 'string' ? selected : selected?.start)),
    ) ??
    enabled.find((d) => d.today) ??
    enabled[0]

  useLayoutEffect(() => {
    if (pending.current) {
      pending.current = false
      focus.current?.focus()
    }
  }, [current?.value])

  function navigate(key: string, date: string) {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    }

    if (key === 'Escape' && anchor) {
      setAnchor(undefined)
      return true
    }

    const index = calendar.days.findIndex((d) => d.value === date)
    const offset = key === 'Home' ? -(index % 7) : key === 'End' ? 6 - (index % 7) : offsets[key]

    if (offset === undefined && key !== 'PageUp' && key !== 'PageDown') {
      return false
    }

    const target = dayDate(date)

    if (offset !== undefined) {
      target.setUTCDate(target.getUTCDate() + offset)
    } else {
      target.setUTCMonth(target.getUTCMonth() + (key === 'PageUp' ? -1 : 1), 1)
    }

    // Move past unavailable days so a disabled date cannot trap keyboard focus.
    if (key.startsWith('Arrow') && offset) {
      while (
        calendar.days.some((day) => !day.outside && day.disabled && day.value === isoDay(target))
      ) {
        target.setUTCDate(target.getUTCDate() + offset)
      }
    }

    const next = isoDay(target)

    if (next < calendar.month) {
      if (!calendar.canPrevious) {
        return true
      }

      calendar.move(-1)
    } else if (next >= changeMonth(calendar.month, 1)) {
      if (!calendar.canNext) {
        return true
      }

      calendar.move(1)
    } else if (!enabled.some((d) => d.value === next)) {
      return true
    }

    pending.current = next !== date
    setCursor(next)
    return true
  }

  function select(date: string) {
    if (!days.some((d) => d.value === date && !d.disabled)) {
      return
    }

    setCursor(date)
    if (props.mode !== 'range') {
      if (props.value === undefined) {
        setSelection(date)
      }

      props.onValueChange?.(date)
      return
    }

    if (!anchor) {
      setAnchor(date)
      return
    }

    const [start, end] = [anchor, date].sort()

    if (props.value === undefined) {
      setSelection({ start, end })
    }

    setAnchor(undefined)
    props.onValueChange?.({ start, end })
  }

  const days = calendar.days.map((day) => {
    const marked = anchor
      ? day.value === anchor
      : typeof selected === 'string'
        ? day.value === selected
        : Boolean(selected && day.value >= selected.start && day.value <= selected.end)

    const disabled =
      day.disabled ||
      Boolean(
        anchor &&
        props.mode === 'range' &&
        props.isRangeAllowed &&
        !props.isRangeAllowed({
          start: anchor < day.value ? anchor : day.value,
          end: anchor < day.value ? day.value : anchor,
        }),
      )

    return { ...day, disabled, selected: marked }
  })

  function getDayProps(day: (typeof days)[number]) {
    const { disabled, selected: marked } = day

    return {
      type: 'button',
      role: 'gridcell',
      'aria-label': day.label,
      'aria-selected': marked,
      'data-selected': marked || undefined,
      'data-disabled': disabled || undefined,
      'aria-current': day.today ? 'date' : undefined,
      'aria-disabled': disabled,
      ref: current?.value === day.value ? focus : undefined,
      tabIndex: current?.value === day.value ? 0 : -1,
      onKeyDown: (event) => {
        if (navigate(event.key, day.value)) {
          event.preventDefault()
          event.stopPropagation()
        }
      },
      onClick: () => select(day.value),
    } satisfies import('react').JSX.IntrinsicElements['button'] & Record<`data-${string}`, unknown>
  }

  return {
    ...calendar,
    days,
    selected,
    anchor,
    select,
    getDayProps,
    getPreviousButtonProps: () => ({
      type: 'button' as const,
      disabled: !calendar.canPrevious,
      onClick: () => calendar.move(-1),
    }),
    getNextButtonProps: () => ({
      type: 'button' as const,
      disabled: !calendar.canNext,
      onClick: () => calendar.move(1),
    }),
  }
}

/** An inline month calendar for picking dates and inclusive ranges. */
export function Calendar(props: CalendarProps) {
  const calendar = useCalendar(props)
  const { anchor } = calendar

  return (
    <fieldset
      aria-label={props.label ?? 'Calendar'}
      className={cx(styles.calendar, props.className)}
    >
      <div className={styles.calendarHeader}>
        <Rounded.button
          className={styles.calendarNavigation}
          {...calendar.getPreviousButtonProps()}
        >
          Previous month
        </Rounded.button>
        <span aria-live="polite">{calendar.title}</span>
        <Rounded.button className={styles.calendarNavigation} {...calendar.getNextButtonProps()}>
          Next month
        </Rounded.button>
      </div>
      <table role="grid" aria-label={calendar.title} className={styles.calendarGrid}>
        <thead>
          <tr>
            {calendar.days.slice(0, 7).map((day) => (
              <th key={day.value}>{day.weekday}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 6 }, (_, week) => (
            <tr key={week}>
              {calendar.days.slice(week * 7, week * 7 + 7).map((day) => {
                return (
                  <td role="presentation" key={day.value}>
                    {!day.outside && (
                      <Rounded.button {...calendar.getDayProps(day)} className={styles.calendarDay}>
                        {props.renderDay ? props.renderDay(day) : day.number}
                      </Rounded.button>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {anchor && <div role="status">Choose the other date in the range.</div>}
    </fieldset>
  )
}
