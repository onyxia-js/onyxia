import { Rounded } from 'onyxia/polish/corners.js'
import type { Value as MotionValue } from 'one/values'
import { type PartMotion, useControlProgress } from 'onyxia/controls/motion.js'

import { platform } from 'one'
import { defineSkin, SkinProvider } from 'one/skin'
import {
  Focus,
  Slider as OneSlider,
  Switch as OneSwitch,
  Progress,
  Toggle,
  ToggleGroup,
} from 'one/ui'

import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { cx } from 'onyxia/cx/index.js'

import styles from './controls.module.css'

import { partClass } from 'onyxia/controls/editors.js'

// A matching role makes One use its shared control parts on iOS and Android.
// CSS supplies geometry and lets the caller override paint via the cascade.
const shared = defineSkin({
  name: 'onyxia-controls',
  parts: {
    'onyxia-switch': { style: { display: 'flex' } },
    'onyxia-slider': { style: { display: 'flex' } },
    'onyxia-toggle': { style: { display: 'inline-flex' } },
    'onyxia-progress': { style: { display: 'flex' } },
  },
})

/** Switch state and labeling props from One's switch, with optional commit. */
export type SwitchProps = Omit<
  ComponentProps<typeof OneSwitch.Root>,
  'children' | 'skin' | 'render' | 'size'
> & {
  /** Visible label beside the track. */
  label?: string
  /** Put the label before or after the track. */
  labelPosition?: 'start' | 'end'
  /** Smaller track and thumb. */
  size?: 'small' | 'regular'
  /** Bind values to the thumb using animated checked progress. */
  thumbMotion?: (checkedProgress: MotionValue<number>) => PartMotion
  /** Persists the new value. A rejection restores the previous check state. */
  changeAction?: (checked: boolean) => void | Promise<void>
  /** Receives an error after a rejected change. */
  onChangeError?: (error: unknown) => void
}

/**
 * A toggle switch drawn with shared One parts and switch semantics.
 *
 * @featured
 */
export function Switch({
  label,
  thumbMotion,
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
  const current = checked ?? inner
  const checkedProgress = useControlProgress(current ? 1 : 0)
  const generated = useId()
  const id = props.id ?? generated
  const change: NonNullable<SwitchProps['onCheckedChange']> = async (next, details) => {
    if (inFlight.current) {
      return
    }

    onCheckedChange?.(next, details)
    if (details.canceled) {
      return
    }

    setInner(next)
    if (!changeAction || details.reason === 'form-reset') {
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

  const caption = label && <label htmlFor={id}>{label}</label>

  return (
    <div className={styles.switchRow}>
      {labelPosition === 'start' && caption}
      <SkinProvider skin={shared}>
        <OneSwitch.Root
          {...props}
          id={id}
          aria-label={props['aria-label'] ?? (props['aria-labelledby'] ? undefined : label)}
          aria-busy={pending || undefined}
          checked={current}
          defaultChecked={defaultChecked}
          disabled={disabled}
          readOnly={props.readOnly || pending}
          onCheckedChange={change}
          skin="onyxia-switch"
          className={partClass(styles.switch, className)}
          data-size={size}
        >
          <OneSwitch.Thumb
            render={(part) => <span {...part} motion={thumbMotion?.(checkedProgress)} />}
            className={styles.switchThumb}
          />
        </OneSwitch.Root>
      </SkinProvider>
      {labelPosition === 'end' && caption}
    </div>
  )
}

type SliderValue = number | readonly number[]

/** Parts that accept caller-supplied classes on a Slider. */
export type SliderPart = 'root' | 'readout' | 'control' | 'track' | 'fill' | 'thumb'

/** A single value or range, with One's dragging and keyboard APIs. */
export type SliderProps<Value extends SliderValue = number> = Omit<
  ComponentProps<typeof OneSlider.Root<Value>>,
  'children' | 'skin' | 'render' | 'minStepsBetweenValues' | 'onValueCommitted' | 'format'
> & {
  /** Number formatting options or a custom formatter. */
  format?: Intl.NumberFormatOptions | ((value: number) => string)
  /** Drag the filled interval as a unit for two-thumb sliders. */
  dragRange?: boolean
  /** Minimum gap in steps between adjacent thumbs. */
  minStepsBetweenThumbs?: number
  /** Receives the final value after an interaction. */
  onValueCommit?: ComponentProps<typeof OneSlider.Root<Value>>['onValueCommitted']
  /**
   * Reports the pointer's unsnapped track fraction from 0 (minimum) to 1 (maximum).
   * Receives null on leave, touch release or cancellation. Presses and drags still edit the value.
   */
  onTrackPreview?: (fraction: number | null) => void
  /** Visible label and base accessible name for the thumbs. */
  label?: string
  /** Displays the formatted value beside the label. */
  showValue?: boolean
  /** Bind each thumb using its normalized position from zero to one. */
  thumbMotion?: (thumbProgress: MotionValue<number>, index: number) => PartMotion
  /** Adds classes to the slider's named visual parts. */
  classNames?: Partial<Record<SliderPart, string>>
}

/**
 * A single- or multi-thumb slider drawn with One's shared slider parts.
 *
 * @featured
 */
export function Slider<Value extends SliderValue = number>({
  label,
  showValue,
  className,
  classNames,
  thumbMotion,
  dragRange,
  minStepsBetweenThumbs,
  onValueCommit,
  onTrackPreview,
  format,
  ...props
}: SliderProps<Value>) {
  const value = props.value ?? props.defaultValue
  const range = useRangeDrag<Value>({ ...props, dragRange, onValueCommit })
  const preview = useTrackPreview(
    range.track,
    props.orientation === 'vertical',
    props.disabled ? undefined : onTrackPreview,
  )

  const count = Array.isArray(value) ? value.length : 1
  const name = props['aria-label'] ?? label

  return (
    <SkinProvider skin={shared}>
      <OneSlider.Root<Value>
        format={typeof format === 'function' ? undefined : format}
        minStepsBetweenValues={minStepsBetweenThumbs}
        onValueCommitted={onValueCommit}
        {...props}
        {...range.rootProps}
        skin="onyxia-slider"
        className={partClass(cx(styles.slider, classNames?.root), className)}
      >
        {(label || showValue) && (
          <div className={cx(styles.readout, classNames?.readout)}>
            {label && <span>{label}</span>}
            {showValue && (
              <OneSlider.Value>
                {typeof format === 'function'
                  ? (_, values) => values.map(format).join(' – ')
                  : undefined}
              </OneSlider.Value>
            )}
          </div>
        )}
        <OneSlider.Control {...preview} className={cx(styles.sliderTarget, classNames?.control)}>
          <OneSlider.Track
            render={
              classNames?.track === styles.colorSlider
                ? (part) => <Rounded.div {...part} />
                : undefined
            }
            ref={range.track}
            className={cx(styles.sliderTrack, classNames?.track)}
          >
            <OneSlider.Indicator
              {...range.fillProps}
              style={dragRange ? { pointerEvents: 'auto', touchAction: 'none' } : undefined}
              className={cx(styles.sliderFill, classNames?.fill)}
            />
            {Array.from({ length: count }, (_, index) => (
              <OneSlider.Thumb
                render={
                  thumbMotion
                    ? (part, state) => (
                        <SliderThumb
                          part={part}
                          binding={thumbMotion}
                          index={index}
                          position={Math.max(
                            0,
                            Math.min(1, (state.value - state.min) / (state.max - state.min || 1)),
                          )}
                        />
                      )
                    : undefined
                }
                // One identifies each ordered thumb by index.
                key={index}
                index={index}
                className={cx(styles.sliderThumb, classNames?.thumb)}
                aria-label={count === 1 ? name : name ? `${name} ${index + 1}` : undefined}
                aria-labelledby={props['aria-labelledby']}
              />
            ))}
          </OneSlider.Track>
        </OneSlider.Control>
      </OneSlider.Root>
    </SkinProvider>
  )
}

/** Toggle button props, including controlled or uncontrolled pressed state. */
export type ToggleButtonProps = Omit<ComponentProps<typeof Toggle>, 'skin' | 'render'>

const IOSGroup = createContext<{ disabled: boolean } | null>(null)

/** A pressed/unpressed button with shared visuals and One toggle semantics. */
export function ToggleButton({ className, ...props }: ToggleButtonProps) {
  const group = use(IOSGroup)
  const toggle = (
    <Toggle
      {...props}
      skin="onyxia-toggle"
      render={(part) => (
        <Rounded.button {...(part as import('one/jsx').JSX.IntrinsicElements['button'])} />
      )}
      className={partClass(cx(styles.box, styles.toggle), className)}
    />
  )

  return (
    <SkinProvider skin={shared}>
      {group ? <Focus.Item disabled={group.disabled || props.disabled} render={toggle} /> : toggle}
    </SkinProvider>
  )
}

/** Single- or multiple-press group props with One's roving keyboard navigation. */
export type ToggleButtonGroupProps = Omit<ComponentProps<typeof ToggleGroup>, 'skin' | 'render'>

/** Groups toggle buttons into one keyboard stop. */
export function ToggleButtonGroup({
  className,
  children,
  orientation = 'horizontal',
  loopFocus = true,
  ...props
}: ToggleButtonGroupProps) {
  if (platform === 'ios') {
    // One's iOS ToggleGroup owns group state but only the system widget handles
    // navigation. Supply One's roving focus group for the themed HTML buttons.
    return (
      <Focus.Group orientation={orientation} loop={loopFocus}>
        <IOSGroup value={{ disabled: props.disabled ?? false }}>
          <ToggleGroup
            {...props}
            orientation={orientation}
            className={partClass(styles.toggleGroup, className)}
          >
            {children}
          </ToggleGroup>
        </IOSGroup>
      </Focus.Group>
    )
  }

  return (
    <ToggleGroup
      {...props}
      orientation={orientation}
      loopFocus={loopFocus}
      className={partClass(styles.toggleGroup, className)}
    >
      {children}
    </ToggleGroup>
  )
}

/** Progress props, with a null value for indeterminate progress. */
export type ProgressBarProps = Omit<
  ComponentProps<typeof Progress.Root>,
  'children' | 'skin' | 'render'
> & {
  /** Accessible name and optional visible caption. */
  label: string
  /** Hides the caption while retaining its accessible name. */
  hideLabel?: boolean
  /** Shows the formatted value. */
  showValue?: boolean
  /** The track fill's semantic color. */
  variant?: 'accent' | 'success' | 'warning' | 'error' | 'neutral'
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
    <SkinProvider skin={shared}>
      <Progress.Root
        {...props}
        aria-label={props['aria-label'] ?? label}
        skin="onyxia-progress"
        className={partClass(styles.progress, className)}
        data-variant={variant}
      >
        {(!hideLabel || showValue) && (
          <div className={styles.readout}>
            {!hideLabel && <span>{label}</span>}
            {showValue && <Progress.Value />}
          </div>
        )}
        <Progress.Track className={styles.progressTrack}>
          <Progress.Indicator className={styles.progressFill} />
        </Progress.Track>
      </Progress.Root>
    </SkinProvider>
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
    <span role="status" aria-label={label} className={cx(styles.spinner, className)}>
      <span className={styles.spinnerRing} data-size={size} aria-hidden />
      {children}
    </span>
  )
}

// One captures drags on Control. Measure Track so the readout and hit area don't affect the scale.
function useTrackPreview(
  track: React.RefObject<HTMLDivElement | null>,
  vertical: boolean,
  onPreview: SliderProps['onTrackPreview'],
) {
  const active = useRef<SliderProps['onTrackPreview']>(undefined)
  const enabled = !!onPreview

  function clear() {
    const notify = active.current

    active.current = undefined
    notify?.(null)
  }

  useLayoutEffect(() => clear, [enabled, vertical])

  if (!onPreview) {
    return
  }

  const preview = (event: React.PointerEvent) => {
    const element = track.current

    if (!element) {
      return
    }

    const box = element.getBoundingClientRect()
    const size = vertical ? box.height : box.width

    if (!size) {
      clear()
      return
    }

    const offset = vertical ? event.clientY - box.top : event.clientX - box.left
    const reverse = vertical || getComputedStyle(element).getPropertyValue('direction') === 'rtl'
    const fraction = Math.min(1, Math.max(0, offset / size))

    active.current = onPreview
    onPreview(reverse ? 1 - fraction : fraction)
  }

  return {
    onPointerDown: preview,
    onPointerMove: preview,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onPointerUp(event: React.PointerEvent) {
      if (event.pointerType === 'touch') {
        clear()
      }
    },
  }
}

function SliderThumb({
  position,
  binding,
  part,
  index,
}: {
  position: number
  index: number
  part: import('one/jsx').JSX.IntrinsicElements['span']
  binding: NonNullable<SliderProps['thumbMotion']>
}) {
  const progress = useControlProgress(position, 'reposition', true)

  return <span {...part} motion={binding(progress, index)} />
}

/** Moves a pair of slider thumbs together, clamping the displacement at either bound. */
export function useRangeDrag<Value extends SliderValue>(props: SliderProps<Value>) {
  const { min = 0, max = 100, step = 1, orientation, disabled, dragRange } = props
  const [inner, set] = useState(props.defaultValue)
  const value = props.value ?? inner
  const track = useRef<HTMLDivElement | null>(null)
  const drag = useRef<
    | { id: number; start: number; size: number; first: number; last: number; next: Value }
    | undefined
  >(undefined)

  const vertical = orientation === 'vertical'
  function change(next: Value, details: OneSlider.SliderValueChangeDetails) {
    props.onValueChange?.(next, details)
    if (!details.canceled && props.value === undefined) {
      set(next)
    }
  }

  function details() {
    let canceled = false

    return {
      reason: 'drag' as const,
      event: undefined,
      get canceled() {
        return canceled
      },
      cancel() {
        canceled = true
      },
    }
  }

  function move(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current

    if (!d || e.pointerId !== d.id || disabled) {
      return
    }

    const raw = (((vertical ? -e.clientY : e.clientX) - d.start) * (max - min)) / d.size
    const delta = Math.max(min - d.first, Math.min(max - d.last, Math.round(raw / step) * step))
    const next = [d.first + delta, d.last + delta].map((n) =>
      Number(n.toFixed(10)),
    ) as unknown as Value

    if ((d.next as readonly number[])[0] === (next as readonly number[])[0]) {
      return
    }

    const event = details()

    change(next, event)
    if (!event.canceled) {
      d.next = next
    }
  }

  const enabled = dragRange && Array.isArray(value) && value.length === 2

  return {
    rootProps: enabled ? { value, defaultValue: undefined, onValueChange: change } : {},
    track,
    fillProps:
      enabled && !disabled
        ? {
            onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
              const box = track.current?.getBoundingClientRect()

              if (!box || drag.current || e.button !== 0 || step <= 0) {
                return
              }

              const size = vertical ? box.height : box.width

              if (!size) {
                return
              }

              e.stopPropagation()
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = {
                id: e.pointerId,
                start: vertical ? -e.clientY : e.clientX,
                size,
                first: value[0],
                last: value[1],
                next: value,
              }
            },
            onPointerMove: move,
            onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
              const d = drag.current

              if (d?.id !== e.pointerId) {
                return
              }

              move(e)
              drag.current = undefined
              props.onValueCommit?.(d.next, details())
            },
            onPointerCancel() {
              const d = drag.current

              drag.current = undefined
              if (d) {
                change([d.first, d.last] as unknown as Value, details())
              }
            },
            onLostPointerCapture() {
              drag.current = undefined
            },
          }
        : {},
  }
}
