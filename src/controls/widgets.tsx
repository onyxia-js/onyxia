import { progress, type ProgressOptions } from '@ui-sdk/core/progress'
import { slider, type SliderOptions } from '@ui-sdk/core/slider'
import { switchPrimitive, type SwitchOptions } from '@ui-sdk/core/switch'
import {
  toggle,
  type ToggleGroupOptions,
  type ToggleOptions,
} from '@ui-sdk/core/toggle'

import type { ChangeDetails } from '@ui-sdk/core'
import {
  type ReactNode,
  Children,
  Fragment,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
} from 'react'

import type { JSX } from 'one/jsx'

import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'

import styles from './controls.module.css'

const SwitchParts = createParts(switchPrimitive, {
  root: 'button',
  thumb: 'span',
  input: 'input',
})

const SliderParts = createParts(slider, {
  root: 'div',
  control: 'div',
  track: 'div',
  indicator: 'div',
  thumb: 'div',
  'thumb-input': 'input',
  value: 'output',
  input: 'input',
})

const ToggleParts = createParts(toggle, {
  root: 'button',
  icon: 'span',
})

const ProgressParts = createParts(progress, {
  root: 'div',
  track: 'div',
  indicator: 'div',
  label: 'span',
  value: 'span',
})

/** Switch state and labeling props, with an optional asynchronous commit. */
export type SwitchProps = Omit<
  SwitchOptions & JSX.IntrinsicElements['button'],
  'children' | 'className'
> & {
  /** Visible label beside the track. */
  label?: string
  /** Put the label before or after the track. */
  labelPosition?: 'start' | 'end'
  /** Smaller track and thumb. */
  size?: 'small' | 'regular'
  /** Persists the new value. A rejection restores the previous check state. */
  changeAction?: (checked: boolean) => void | Promise<void>
  /** Receives an error after a rejected change. */
  onChangeError?: (error: unknown) => void
  /** Extra CSS class on the switch track. */
  className?: string
}

/**
 * A toggle switch with shared state and custom HTML rendering.
 *
 * @featured
 */
export function Switch({
  label,
  labelPosition = 'end',
  size = 'regular',
  className,
  checked,
  defaultChecked = false,
  disabled,
  onCheckedChange,
  changeAction,
  onChangeError,
  ...props
}: SwitchProps) {
  const [inner, setInner] = useState(defaultChecked)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  const generatedId = useId()
  const switchId = props.id ?? generatedId
  const labelId = useId()
  const current = checked ?? inner
  const change: NonNullable<SwitchProps['onCheckedChange']> = async (
    next,
    details,
  ) => {
    if (inFlight.current) {
      return
    }

    onCheckedChange?.(next, details)
    if (details.canceled) {
      return
    }

    setInner(next)
    if (!changeAction || details.reason === 'reset') {
      return
    }

    inFlight.current = true
    setPending(true)
    try {
      await changeAction(next)
    } catch (error) {
      setInner(current)
      if (checked !== undefined) {
        onCheckedChange?.(current, details)
      }

      onChangeError?.(error)
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  const caption = label && (
    <label htmlFor={switchId} id={labelId}>
      {label}
    </label>
  )

  return (
    <div
      className={styles.switchRow}
      data-disabled={disabled || undefined}
      data-label-position={labelPosition}
    >
      {labelPosition === 'start' && caption}
      <SwitchParts.Root
        {...props}
        id={switchId}
        aria-label={
          props['aria-label'] ??
          (props['aria-labelledby'] || label ? undefined : 'Switch')
        }
        aria-labelledby={
          props['aria-labelledby'] ??
          (props['aria-label'] || !label ? undefined : labelId)
        }
        aria-busy={pending || undefined}
        checked={current}
        defaultChecked={defaultChecked}
        disabled={disabled}
        readOnly={props.readOnly || pending}
        onCheckedChange={change}
        className={cx(styles.switch, className)}
        data-size={size}
      >
        <SwitchParts.Input className={styles.visuallyHidden} />
        <SwitchParts.Thumb className={styles.switchThumb} />
      </SwitchParts.Root>
      {labelPosition === 'end' && caption}
    </div>
  )
}

type SliderValueType = number | number[]

/** Parts that accept caller-supplied classes on a Slider. */
export type SliderPart =
  | 'root'
  | 'readout'
  | 'control'
  | 'track'
  | 'fill'
  | 'thumb'

/** A single value or range, with shared drag and keyboard behavior. */
export type SliderProps<Value extends SliderValueType = number> = Omit<
  JSX.IntrinsicElements['div'],
  keyof SliderOptions<Value> | 'children' | 'className'
> & SliderOptions<Value> & {
  /** Visible label and base accessible name for the thumbs. */
  label?: string
  /** Displays the formatted value beside the label. */
  showValue?: boolean
  /** Adds classes to the slider's named visual parts. */
  classNames?: Partial<Record<SliderPart, string>>
  /** Extra CSS class on the root. */
  className?: string
}

/**
 * A single- or multi-thumb slider with Onyxia-rendered controls.
 *
 * @featured
 */
export function Slider<Value extends SliderValueType = number>({
  label,
  showValue,
  className,
  classNames,
  ...props
}: SliderProps<Value>) {
  const value = props.value ?? props.defaultValue
  const count = Array.isArray(value) ? value.length : 1
  const name = props['aria-label'] ?? label

  return (
    <SliderParts.Root
      {...props}
      aria-label={props['aria-label'] ?? label}
      className={cx(styles.slider, classNames?.root, className)}
    >
      {props.name && <SliderParts.Input className={styles.visuallyHidden} />}
      {(label || showValue) && (
        <div className={cx(styles.readout, classNames?.readout)}>
          {label && <span>{label}</span>}
          {showValue && (
            <SliderParts.Value>{(state) => state.text}</SliderParts.Value>
          )}
        </div>
      )}
      <SliderParts.Control
        className={cx(styles.sliderTarget, classNames?.control)}
      >
        <SliderParts.Track
          className={cx(styles.sliderTrack, classNames?.track)}
        >
          <SliderParts.Indicator
            className={cx(styles.sliderFill, classNames?.fill)}
          />
          {Array.from({ length: count }, (_, index) => (
            <SliderParts.Thumb
              key={index}
              index={index}
              className={cx(styles.sliderThumb, classNames?.thumb)}
            >
              <SliderParts.ThumbInput
                index={index}
                className={styles.visuallyHidden}
                aria-label={
                  count === 1 ? name : name ? `${name} ${index + 1}` : undefined
                }
                aria-labelledby={props['aria-labelledby']}
              />
            </SliderParts.Thumb>
          ))}
        </SliderParts.Track>
      </SliderParts.Control>
    </SliderParts.Root>
  )
}

/** Toggle button props, including controlled or uncontrolled pressed state. */
export type ToggleButtonProps = Omit<
  ToggleOptions & JSX.IntrinsicElements['button'],
  'className' | 'group'
> & {
  /** Extra CSS class on the button. */
  className?: string
}

type ToggleGroupContextValue = {
  value: readonly string[]
  disabled: boolean
  activeValue: string | null
  focus: (value: string) => void
  change: (
    value: string,
    pressed: boolean,
    details: ChangeDetails<'press' | 'imperative'>,
  ) => void
  registerButton: (value: string, button: { focus: () => void } | null) => void
}

const ToggleGroupContext = createContext<ToggleGroupContextValue | null>(null)

function toggleValues(children: ReactNode) {
  const values: { value: string; disabled: boolean }[] = []

  Children.forEach(children, (child) => {
    if (
      !isValidElement<{
        value?: string
        disabled?: boolean
        children?: ReactNode
      }>(child)
    ) {
      return
    }

    if (child.type === Fragment) {
      values.push(...toggleValues(child.props.children))
      return
    }

    if (child.type === ToggleButton && typeof child.props.value === 'string') {
      values.push({
        value: child.props.value,
        disabled: child.props.disabled ?? false,
      })
    }
  })

  return values
}

/** A pressed or unpressed button with shared toggle behavior. */
export function ToggleButton({
  className,
  ref,
  value,
  pressed,
  defaultPressed = false,
  disabled,
  onPressedChange,
  onFocus,
  ...props
}: ToggleButtonProps) {
  const group = useContext(ToggleGroupContext)
  const grouped = group !== null && value !== undefined
  const buttonRef = useCallback(
    (button: HTMLButtonElement | null) => {
      if (group && typeof value === 'string') {
        group.registerButton(value, button)
      }

      if (typeof ref === 'function') {
        ref(button)
      } else if (ref) {
        ref.current = button
      }
    },
    [group, grouped, ref, value],
  )

  return (
    <ToggleParts.Root
      {...props}
      ref={buttonRef}
      value={value}
      pressed={grouped ? group.value.includes(value) : pressed}
      defaultPressed={grouped ? undefined : defaultPressed}
      disabled={disabled || undefined}
      aria-disabled={(grouped && group.disabled) || undefined}
      tabIndex={
        grouped && group.activeValue
          ? group.activeValue === value
            ? 0
            : -1
          : undefined
      }
      data-toggle-value={grouped ? value : undefined}
      onFocus={(event) => {
        onFocus?.(event)
        if (group && typeof value === 'string') {
          group.focus(value)
        }
      }}
      onPressedChange={(next, details) => {
        if (grouped && group.disabled) {
          return
        }

        onPressedChange?.(next, details)
        if (!details.canceled && group && typeof value === 'string') {
          group.change(value, next, details)
        }
      }}
      className={cx(styles.box, styles.toggle, className)}
    />
  )
}

/** Single- or multiple-press group props with roving keyboard navigation. */
export type ToggleButtonGroupProps<Value extends string = string> = Omit<
  ToggleGroupOptions<Value>,
  'loop'
> &
  Omit<
    JSX.IntrinsicElements['fieldset'],
    'onChange' | 'value' | 'defaultValue'
  > & {
    /** Whether arrow-key focus wraps from the last button to the first. */
    loopFocus?: boolean
    /** Extra CSS class on the group. */
    className?: string
  }

/** Groups toggle buttons into one keyboard stop. */
export function ToggleButtonGroup<Value extends string = string>({
  className,
  children,
  orientation = 'horizontal',
  loopFocus = true,
  value,
  defaultValue = [],
  onValueChange,
  multiple,
  deselectable = true,
  disabled = false,
  ...props
}: ToggleButtonGroupProps<Value>) {
  const { 'aria-label': groupLabel, ...groupProps } = props
  const [inner, setInner] = useState<Value[]>(defaultValue)
  const [activeValue, setActiveValue] = useState<string | null>(null)
  const buttonRefs = useRef(new Map<string, { focus: () => void }>())
  const selected = value ?? inner
  const availableValues = toggleValues(children)
    .filter((item) => !item.disabled)
    .map((item) => item.value)

  const selectedValue = selected.find((item) => availableValues.includes(item))
  const rovingValue =
    (activeValue && availableValues.includes(activeValue)
      ? activeValue
      : null) ??
    selectedValue ??
    availableValues[0] ??
    null

  const registerButton = useCallback(
    (key: string, button: { focus: () => void } | null) => {
      if (button) {
        buttonRefs.current.set(key, button)
      } else {
        buttonRefs.current.delete(key)
      }
    },
    [],
  )

  function change(
    key: string,
    pressed: boolean,
    detail: ChangeDetails<'press' | 'imperative'>,
  ) {
    const next = multiple
      ? pressed
        ? [...selected, key as Value]
        : selected.filter((item) => item !== key)
      : pressed
        ? [key as Value]
        : deselectable
          ? []
          : selected

    let canceled = false

    onValueChange?.(next, {
      reason: 'item-press',
      event: detail.event,
      source: detail.source,
      cancel: () => {
        canceled = true
      },
      get canceled() {
        return canceled
      },
    })

    if (!canceled && value === undefined) {
      setInner(next)
    }
  }

  function onKeyDown(
    event: Parameters<
      NonNullable<JSX.IntrinsicElements['fieldset']['onKeyDown']>
    >[0],
  ) {
    props.onKeyDown?.(event)
    if (event.defaultPrevented || event.shiftKey) {
      return
    }

    const forward = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown'
    const backward = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp'

    if (event.key !== forward && event.key !== backward) {
      return
    }

    if (availableValues.length < 2) {
      return
    }

    const current = availableValues.indexOf(rovingValue ?? '')
    const direction = event.key === forward ? 1 : -1
    const next =
      current < 0
        ? direction > 0
          ? 0
          : availableValues.length - 1
        : current + direction

    if (!loopFocus && (next < 0 || next >= availableValues.length)) {
      return
    }

    const nextValue =
      availableValues[(next + availableValues.length) % availableValues.length]

    const button = buttonRefs.current.get(nextValue)

    if (!button) {
      return
    }

    event.preventDefault()
    button.focus()
  }

  return (
    <ToggleGroupContext.Provider
      value={{
        value: selected,
        disabled,
        activeValue: rovingValue,
        focus: setActiveValue,
        registerButton,
        change,
      }}
    >
      <fieldset
        {...groupProps}
        aria-disabled={disabled || undefined}
        data-orientation={orientation}
        className={cx(styles.choiceGroup, styles.toggleGroup, className)}
        onKeyDown={onKeyDown}
      >
        {groupLabel && (
          <legend className={styles.visuallyHidden}>{groupLabel}</legend>
        )}
        {children}
      </fieldset>
    </ToggleGroupContext.Provider>
  )
}

/** Progress props, with a null value for indeterminate progress. */
export type ProgressBarProps = Omit<
  ProgressOptions & JSX.IntrinsicElements['div'],
  'children' | 'className'
> & {
  /** Accessible name and optional visible caption. */
  label: string
  /** Hides the caption while retaining its accessible name. */
  hideLabel?: boolean
  /** Shows the formatted value. */
  showValue?: boolean
  /** The track fill's semantic color. */
  variant?: 'accent' | 'success' | 'warning' | 'error' | 'neutral'
  /** Extra CSS class on the progress indicator. */
  className?: string
}

/** A themed determinate or indeterminate task indicator. */
export function ProgressBar({
  label,
  hideLabel,
  showValue,
  variant = 'accent',
  className,
  ...props
}: ProgressBarProps) {
  return (
    <ProgressParts.Root
      {...props}
      aria-label={props['aria-label'] ?? label}
      className={cx(styles.progress, className)}
      data-variant={variant}
    >
      {(!hideLabel || showValue) && (
        <div className={styles.readout}>
          {!hideLabel && <ProgressParts.Label>{label}</ProgressParts.Label>}
          {showValue && (
            <ProgressParts.Value>{(state) => state.text}</ProgressParts.Value>
          )}
        </div>
      )}
      <ProgressParts.Track className={styles.progressTrack}>
        <ProgressParts.Indicator className={styles.progressFill} />
      </ProgressParts.Track>
    </ProgressParts.Root>
  )
}

/** Spinner appearance and accessible status. */
export type SpinnerProps = {
  /** Text announced as the status. */
  label?: string
  /** Visible caption shown beside the animation. */
  children?: ReactNode
  /** Diameter preset. */
  size?: 'small' | 'regular' | 'large'
  /** CSS class on the status element. */
  className?: string
}

/** A shared activity indicator with a reduced-motion treatment. */
export function Spinner({
  label = 'Loading',
  children,
  size = 'regular',
  className,
}: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cx(styles.spinner, className)}
    >
      <span className={styles.spinnerRing} data-size={size} aria-hidden />
      {children}
    </span>
  )
}
