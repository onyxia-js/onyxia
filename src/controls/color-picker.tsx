import { Rounded } from 'onyxia/polish/corners.js'
import { colord, type HsvaColor } from 'colord'
import { useState, createContext, useContext, useRef, useLayoutEffect } from 'react'
import { Slider } from 'onyxia/controls/widgets.js'

import { type ReactNode, useId } from 'react'
import { cx } from 'onyxia/cx/index.js'

import styles from './controls.module.css'

/** A named color offered as a quick selection. */
export type ColorPreset = {
  /** Accessible name of the swatch. */
  label: string
  /** CSS color string selected by the swatch. */
  value: string
}

/** Settings for a flexible color picker with a hue, saturation, and brightness surface. */
export type ColorPickerProps = {
  /** Controlled value. */
  value?: string
  /** Initial value when uncontrolled. */
  defaultValue?: string
  /** Receives the next value. */
  onValueChange?: (value: string) => void
  /** Receives the value when an edit finishes. */
  onValueCommit?: (value: string) => void
  /** Output format for the color. */
  format?: 'hex' | 'rgb' | 'hsl'
  /** Prevents user interaction. */
  disabled?: boolean
  /** Prevents changes while displaying the value. */
  readOnly?: boolean
  /** Field name used in form submission. */
  name?: string
  /** ID of the associated form. */
  form?: string

  /** Accessible name of the picker. */
  label: string
  /** Renders a custom arrangement of ColorArea, ColorSlider, ColorField and ColorSwatch. */
  children?: ReactNode
  /** Adds an opacity slider. */
  showAlpha?: boolean
  /** Preset swatches shown below the editor. */
  presets?: readonly ColorPreset[]
  /** Extra CSS class on the picker group. */
  className?: string
}

/** Options for a slider in a color picker. */
export type ColorSliderProps = {
  /** The channel to edit. Defaults to hue. */
  channel?: 'hue' | 'saturation' | 'brightness' | 'alpha'
  /** Accessible name for the slider thumb. */
  label?: string
  /** Extra CSS class on the slider track. */
  className?: string
}

const ColorContext = createContext<ReturnType<typeof useColorPicker> | null>(null)

/** Access the enclosing ColorPicker from custom controls in its children. */
export function useColorPickerContext() {
  const context = useContext(ColorContext)

  if (!context) {
    throw new Error('Color controls require a ColorPicker')
  }

  return context
}

/** Bind a custom color area to a picker or its context. */
export function useColorArea({
  color,
  disabled,
  readOnly,
  change,
}: ReturnType<typeof useColorPicker>) {
  const dragging = useRef(false)
  function sample(
    event: { currentTarget: HTMLButtonElement; clientX: number; clientY: number },
    commit: boolean,
  ) {
    const rect = event.currentTarget.getBoundingClientRect()

    if (!rect.width || !rect.height) {
      return
    }

    const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)))

    change(
      {
        ...color,
        s: clamp((100 * (event.clientX - rect.left)) / rect.width),
        v: clamp((100 * (rect.bottom - event.clientY)) / rect.height),
      },
      commit,
    )
  }

  return {
    type: 'button',
    disabled: disabled || readOnly,
    style: { touchAction: 'none' as const },
    'aria-label': 'Saturation and brightness',
    'aria-description': 'Saturation ' + color.s + '%, brightness ' + color.v + '%',
    onPointerDown: (event) => {
      dragging.current = true
      event.currentTarget.setPointerCapture?.(event.pointerId)
      sample(event, false)
    },
    onPointerMove: (event) => {
      if (dragging.current) {
        sample(event, false)
      }
    },
    onPointerUp: (event) => {
      if (dragging.current) {
        sample(event, true)
      }

      dragging.current = false
    },
    onPointerCancel: () => {
      dragging.current = false
    },
    onKeyDown: (event) => {
      const x = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
      const y = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0

      if (!x && !y) {
        return
      }

      event.preventDefault()
      change(
        {
          ...color,
          s: Math.max(0, Math.min(100, color.s + x)),
          v: Math.max(0, Math.min(100, color.v + y)),
        },
        true,
      )
    },
  } satisfies import('react').JSX.IntrinsicElements['button']
}

/** Edits saturation and brightness inside a ColorPicker. */
export function ColorArea({
  className,
  label,
}: {
  /** Extra CSS class on the area. */
  className?: string
  /** Accessible name for the area thumb. */
  label?: string
} = {}) {
  const picker = useColorPickerContext()
  const { color, text } = picker
  const bindings = useColorArea(picker)

  return (
    <Rounded.button
      {...bindings}
      aria-label={label ?? bindings['aria-label']}
      className={cx(styles.colorArea, className)}
      style={{
        ...bindings.style,
        position: 'relative',
        background:
          'linear-gradient(transparent,black),linear-gradient(to right,white,hsl(' +
          color.h +
          ',100%,50%))',
      }}
    >
      <span
        className={styles.colorThumb}
        style={{
          position: 'absolute',
          left: color.s + '%',
          top: 100 - color.v + '%',
          backgroundColor: text,
        }}
      />
    </Rounded.button>
  )
}

/** Edits one channel inside a ColorPicker. */
export function ColorSlider({ channel = 'hue', label, className }: ColorSliderProps) {
  const { color, change, disabled, readOnly } = useColorPickerContext()
  const key = ({ hue: 'h', saturation: 's', brightness: 'v', alpha: 'a' } as const)[channel]
  const scale = channel === 'alpha' ? 100 : 1

  return (
    <Slider
      aria-label={label ?? channel}
      disabled={disabled || readOnly}
      value={color[key] * scale}
      min={0}
      max={key === 'h' ? 360 : 100}
      className={className}
      classNames={{ track: styles.colorSlider }}
      onValueChange={(n) => change({ ...color, [key]: n / scale }, false)}
      onValueCommit={(n) => change({ ...color, [key]: n / scale }, true)}
    />
  )
}

/** Displays the current color inside a ColorPicker. */
export function ColorSwatch({
  className,
}: {
  /** Extra CSS class on the swatch. */
  className?: string
} = {}) {
  const { text } = useColorPickerContext()

  return (
    <Rounded.div style={{ backgroundColor: text }} className={cx(styles.colorSwatch, className)} />
  )
}

/** Bind a custom color field to a picker or its context. */
export function useColorField({
  text,
  setValue,
  readOnly,
  disabled,
}: ReturnType<typeof useColorPicker>) {
  const id = useId()
  const [draft, setDraft] = useState<string>()
  function finish() {
    if (draft !== undefined) {
      setValue(draft, true)
    }

    setDraft(undefined)
  }

  return {
    id,
    disabled,
    readOnly,
    'aria-label': 'Color value',
    value: draft ?? text,
    onChange: (event) => {
      const next = event.currentTarget.value

      setDraft(next)
    },
    onBlur: finish,
    onKeyDown: (event) => {
      if (event.defaultPrevented || event.nativeEvent.isComposing) {
        return
      }

      if (event.key === 'Enter') {
        event.preventDefault()
        finish()
      } else if (event.key === 'Escape') {
        setDraft(undefined)
      }
    },
  } satisfies import('react').JSX.IntrinsicElements['input']
}

/** Edits the current color as a CSS string inside a ColorPicker. */
export function ColorField({
  label = 'Color value',
  className,
}: {
  /** Accessible name of the text field. */
  label?: string
  /** Extra CSS class on the field. */
  className?: string
} = {}) {
  const picker = useColorPickerContext()
  const bindings = useColorField(picker)

  return (
    <Rounded.input
      {...bindings}
      aria-label={label}
      className={cx(styles.box, styles.colorField, className)}
    />
  )
}

/** Edit a color independently of the picker layout. Changes preview the value until commit. */
export function useColorPicker(
  options: Pick<
    ColorPickerProps,
    | 'value'
    | 'defaultValue'
    | 'format'
    | 'disabled'
    | 'readOnly'
    | 'onValueChange'
    | 'onValueCommit'
  > = {},
) {
  const { value, defaultValue = '#000000', format, disabled, readOnly } = options
  // HSV controls round channel values. Preserve the parsed color for exact CSS output.
  function parse(input: string) {
    const result = colord(input)

    return { color: result.toHsv(), result }
  }

  const [inner, setInner] = useState(() => parse(value ?? defaultValue))
  const current =
    value === undefined || inner.result.toHex() === colord(value).toHex() ? inner : parse(value)

  const { color, result } = current
  function serialize({ result }: typeof current) {
    return format === 'rgb'
      ? result.toRgbString()
      : format === 'hsl'
        ? result.toHslString()
        : result.toHex()
  }

  // Keep consecutive edits and commit() in one event in sync before React renders.
  const latest = useRef(current)

  useLayoutEffect(() => {
    latest.current = current
  })

  const text = serialize(current)
  function update(next: typeof current, commit: boolean) {
    if (disabled || readOnly) {
      return
    }

    const previous = latest.current

    latest.current = next
    setInner(next)

    const output = serialize(next)

    if (output !== serialize(previous)) {
      options.onValueChange?.(output)
    }

    if (commit) {
      options.onValueCommit?.(output)
    }
  }

  function change(next: HsvaColor, commit = false) {
    const previous = latest.current
    const { h, s, v } = previous.color
    const result =
      next.h === h && next.s === s && next.v === v ? previous.result.alpha(next.a) : colord(next)

    update({ color: next, result }, commit)
  }

  function setValue(next: string, commit = false) {
    const parsed = parse(next)

    if (parsed.result.isValid()) {
      update(parsed, commit)
    }
  }

  function setAlpha(alpha: number, commit = false) {
    if (Number.isFinite(alpha)) {
      change({ ...latest.current.color, a: Math.max(0, Math.min(1, alpha)) }, commit)
    }
  }

  function commit() {
    if (!disabled && !readOnly) {
      options.onValueCommit?.(serialize(latest.current))
    }
  }

  return {
    color,
    text,
    hex: result.toHex(),
    rgb: result.toRgbString(),
    hsl: result.toHslString(),
    alpha: color.a,
    disabled,
    readOnly,
    change,
    setValue,
    setAlpha,
    commit,
  }
}

/**
 * A themed color editor with a preview, presets, and app-owned composition.
 *
 * @featured
 */
export function ColorPicker({
  label,
  children,
  showAlpha,
  presets,
  className,
  ...options
}: ColorPickerProps) {
  const picker = useColorPicker(options)
  const { disabled, readOnly, text } = picker

  return (
    <ColorContext.Provider value={picker}>
      <div role="group" aria-label={label} className={cx(styles.colorPicker, className)}>
        {children ?? (
          <>
            <ColorArea />
            <ColorSlider />
            {showAlpha && <ColorSlider channel="alpha" />}
            <div className={styles.colorValueRow}>
              <ColorSwatch />
              <ColorField />
            </div>
          </>
        )}
        {presets?.length ? (
          <div role="listbox" className={styles.colorPresets} aria-label="Preset colors">
            {presets.map(({ label, value }) => (
              <Rounded.button
                type="button"
                disabled={disabled || readOnly}
                style={{ backgroundColor: value }}
                role="option"
                aria-selected={colord(value).toHex() === colord(text).toHex()}
                onClick={() => picker.setValue(value, true)}
                key={value}
                value={value}
                aria-label={label}
                className={styles.colorSwatch}
              />
            ))}
          </div>
        ) : null}
        {options.name && (
          <input
            type="hidden"
            name={options.name}
            form={options.form}
            disabled={disabled}
            value={text}
          />
        )}
      </div>
    </ColorContext.Provider>
  )
}
