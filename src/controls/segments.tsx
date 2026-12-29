import { Rounded } from 'onyxia/polish/corners.js'
import type { Value as MotionValue } from 'one/values'
import { useControlProgress } from 'onyxia/controls/motion.js'

import { useLayoutEffect } from 'react'
import { useWindowSize } from 'one'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import type { ControlOption } from 'onyxia/controls/select.js'

type Choices = {
  /** Accessible name of the choices. */
  label: string
  /** Controlled selected value. */
  value?: string
  /** Initial uncontrolled value. The first enabled option is the default. */
  defaultValue?: string
  /** Receives the selected value. */
  onValueChange?: (value: string) => void
  /** Disables all choices. */
  disabled?: boolean
  /** Lets the segments share the available width. */
  fill?: boolean
  /** Extra CSS class on the root. */
  className?: string
}

/** A single choice from a group of segments. */
export type SegmentedControlProps = Choices & {
  /** Displayed segments in order. */
  options: readonly ControlOption[]
  /** Name for form submission. */
  name?: string
}

function useChoice({
  options,
  value,
  defaultValue,
  disabled,
  onValueChange,
}: Pick<
  SegmentedControlProps,
  'options' | 'value' | 'defaultValue' | 'disabled' | 'onValueChange'
>) {
  const [inner, setInner] = useState(defaultValue)
  const enabled = options.filter((item) => !item.disabled)
  const selected = value ?? inner ?? enabled.at(0)?.value

  function select(next: string) {
    if (disabled || next === selected || !enabled.some((item) => item.value === next)) {
      return
    }

    if (value === undefined) {
      setInner(next)
    }

    onValueChange?.(next)
  }

  return { selected, select, enabled }
}

/** Bind a single selection to native radios with a shared form name. */
export function useSegmentedControl(props: Omit<SegmentedControlProps, 'className' | 'fill'>) {
  const id = useId()
  const { selected, select } = useChoice({
    ...props,
    defaultValue: props.defaultValue ?? props.options.find((item) => !item.disabled)?.value,
  })

  function getInputProps(item: ControlOption) {
    return {
      type: 'radio',
      name: props.name ?? id,
      value: item.value,
      disabled: props.disabled || item.disabled,
      checked: selected === item.value,
      onChange(event) {
        if (event.currentTarget.checked) {
          select(item.value)
        }
      },
    } satisfies import('react').JSX.IntrinsicElements['input']
  }

  return {
    selected,
    select,
    getInputProps,
    groupProps: { 'aria-label': props.label, disabled: props.disabled },
  }
}

/**
 * A segmented choice styled by Onyxia and backed by native radio inputs.
 *
 * @featured
 */
export function SegmentedControl(props: SegmentedControlProps) {
  const { options, label, fill, className } = props
  const group = useSegmentedControl(props)

  return (
    <Rounded.fieldset
      {...group.groupProps}
      className={cx(styles.segments, className)}
      data-fill={fill || undefined}
    >
      <legend className={styles.visuallyHidden}>{label}</legend>
      {options.map((item) => {
        const input = group.getInputProps(item)

        return (
          <Rounded.label
            key={item.value}
            className={styles.segment}
            data-disabled={input.disabled || undefined}
            data-selected={input.checked || undefined}
          >
            <input {...input} className={styles.visuallyHidden} />
            <span>{item.label}</span>
          </Rounded.label>
        )
      })}
    </Rounded.fieldset>
  )
}

/** A tab and its associated panel. */
export type TabOption = Omit<ControlOption, 'description'> & {
  /** Content of the tab panel. */
  panel: ReactNode
}

/** A tab list and its selection policy. */
export type TabsProps = Choices & {
  /** Render an indicator with animated offset and width in pixels. */
  renderIndicator?: (state: {
    /** Horizontal distance from the tab list start in pixels. */
    indicatorOffset: MotionValue<number>
    /** Selected tab width in pixels. */
    indicatorSize: MotionValue<number>
  }) => ReactNode
  /** Tabs and their panels in display order. */
  options: readonly TabOption[]
  /** Activates a tab when arrow-key navigation focuses it. Defaults to true. */
  activateOnFocus?: boolean
  /** Keeps inactive panels mounted for local component state. */
  keepMounted?: boolean
}

/** Bind a tab list, roving keyboard focus, panels and an optional measured indicator. */
export function useTabs(
  props: Omit<TabsProps, 'options' | 'className' | 'renderIndicator'> & {
    /** Ordered choices. Panel content belongs to the renderer. */
    options: readonly ControlOption[]
    /** Measure the active tab for a custom indicator. */
    measureIndicator?: boolean
  },
) {
  const {
    label,
    options,
    fill,
    disabled,
    activateOnFocus = true,
    keepMounted,
    measureIndicator,
  } = props

  const id = useId()
  const { selected, select, enabled } = useChoice(props)
  const positions = new Map(options.map((option, index) => [option.value, index]))
  const focusable = enabled.some((item) => item.value === selected)
    ? selected
    : enabled.at(0)?.value

  const refs = useRef(new Map<string, HTMLButtonElement>())
  const list = useRef<HTMLDivElement>(null)
  const { width } = useWindowSize()
  const [bounds, setBounds] = useState({ offset: 0, size: 0 })

  useLayoutEffect(() => {
    if (!measureIndicator || selected === undefined) {
      return
    }

    const measure = () => {
      const rect = refs.current.get(selected)?.getBoundingClientRect()
      const container = list.current?.getBoundingClientRect()

      if (rect && container) {
        setBounds((old) =>
          old.offset === rect.left - container.left && old.size === rect.width
            ? old
            : { offset: rect.left - container.left, size: rect.width },
        )
      }
    }

    measure()

    const frame = requestAnimationFrame(measure)

    return () => cancelAnimationFrame(frame)
  }, [selected, width, options, fill, measureIndicator])

  const indicatorOffset = useControlProgress(bounds.offset, 'reposition')
  const indicatorSize = useControlProgress(bounds.size, 'reposition')
  function getTabProps(item: ControlOption) {
    const index = positions.get(item.value)

    return {
      type: 'button',
      role: 'tab',
      id: id + '-tab-' + index,
      'aria-selected': selected === item.value,
      'aria-controls': id + '-panel-' + index,
      tabIndex: focusable === item.value ? 0 : -1,
      disabled: disabled || item.disabled,
      ref: (el: HTMLButtonElement | null) => {
        if (el) {
          refs.current.set(item.value, el)
        } else {
          refs.current.delete(item.value)
        }
      },
      onClick: () => select(item.value),
      onKeyDown(event) {
        const at = enabled.findIndex((option) => option.value === item.value)

        if (disabled || at < 0 || event.defaultPrevented) {
          return
        }

        const pos =
          event.key === 'ArrowRight'
            ? at + 1
            : event.key === 'ArrowLeft'
              ? at - 1
              : event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? enabled.length - 1
                  : undefined

        if (pos === undefined) {
          return
        }

        event.preventDefault()

        const next = enabled[(pos + enabled.length) % enabled.length]

        refs.current.get(next.value)?.focus()
        if (activateOnFocus) {
          select(next.value)
        }
      },
    } satisfies import('react').JSX.IntrinsicElements['button']
  }

  function getPanelProps(item: ControlOption) {
    const index = positions.get(item.value)

    return {
      role: 'tabpanel' as const,
      hidden: selected !== item.value,
      id: id + '-panel-' + index,
      'aria-labelledby': id + '-tab-' + index,
    }
  }

  return {
    selected,
    select,
    indicatorOffset,
    indicatorSize,
    listProps: { ref: list, role: 'tablist' as const, 'aria-label': label },
    getTabProps,
    getPanelProps,
    shouldRenderPanel: (item: ControlOption) => !!keepMounted || selected === item.value,
  }
}

/**
 * A shared tab strip with roving focus and panel semantics.
 *
 * @featured
 */
export function Tabs(props: TabsProps) {
  const { options, fill, className, renderIndicator } = props
  const tabs = useTabs({ ...props, measureIndicator: !!renderIndicator })

  return (
    <div className={cx(styles.tabs, className)}>
      <Rounded.div
        {...tabs.listProps}
        style={renderIndicator ? { position: 'relative' } : undefined}
        className={styles.segments}
        data-fill={fill || undefined}
      >
        {options.map((item) => (
          <Rounded.button key={item.value} {...tabs.getTabProps(item)} className={styles.segment}>
            {item.label}
          </Rounded.button>
        ))}
        {renderIndicator?.({
          indicatorOffset: tabs.indicatorOffset,
          indicatorSize: tabs.indicatorSize,
        })}
      </Rounded.div>
      {options.map((item) =>
        tabs.shouldRenderPanel(item) ? (
          <div key={item.value} {...tabs.getPanelProps(item)}>
            {item.panel}
          </div>
        ) : null,
      )}
    </div>
  )
}
