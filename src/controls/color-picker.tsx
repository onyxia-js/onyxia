import { type ColorPickerOptions, colorPicker } from '@ui-sdk/core/color-picker'

import { type ReactNode, useId } from 'react'
import { createParts } from '../ui-sdk/index'
import styles from './controls.module.css'
import { classNames } from './editors'

/** A named color offered as a quick selection. */
export type ColorPreset = {
  /** Accessible name of the swatch. */
  label: string
  /** CSS color string selected by the swatch. */
  value: string
}

/** Settings for a flexible color picker with a hue, saturation, and brightness surface. */
export type ColorPickerProps = Pick<
  ColorPickerOptions,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'onValueCommit'
  | 'format'
  | 'disabled'
  | 'readOnly'
  | 'name'
  | 'form'
> & {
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

const ColorParts = createParts(colorPicker, {
  root: 'div',
  area: 'div',
  'area-thumb': 'div',
  slider: 'div',
  'slider-thumb': 'div',
  swatch: 'div',
  input: 'input',
  swatches: 'div',
  'swatch-item': 'button',
  'hidden-input': 'input',
})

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
  return (
    <ColorParts.Area className={classNames(styles.colorArea, className)}>
      <ColorParts.AreaThumb className={styles.colorThumb} aria-label={label} />
    </ColorParts.Area>
  )
}

/** Edits one channel inside a ColorPicker. */
export function ColorSlider({
  channel = 'hue',
  label,
  className,
}: ColorSliderProps) {
  return (
    <ColorParts.Slider
      channel={channel}
      className={classNames(styles.colorSlider, className)}
    >
      <ColorParts.SliderThumb
        className={styles.colorThumb}
        aria-label={label}
      />
    </ColorParts.Slider>
  )
}

/** Displays the current color inside a ColorPicker. */
export function ColorSwatch({
  className,
}: {
  /** Extra CSS class on the swatch. */
  className?: string
} = {}) {
  return (
    <ColorParts.Swatch className={classNames(styles.colorSwatch, className)} />
  )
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
  const id = useId()

  return (
    <ColorParts.Input
      id={id}
      aria-label={label}
      className={classNames(styles.box, styles.colorField, className)}
      render={(props) => (
        <input {...props} value={undefined} defaultValue={props.value} />
      )}
    />
  )
}

/** A themed color editor with a preview, presets, and app-owned composition. */
export function ColorPicker({
  label,
  children,
  showAlpha,
  presets,
  className,
  ...options
}: ColorPickerProps) {
  return (
    <ColorParts.Root
      {...options}
      aria-label={label}
      className={classNames(styles.colorPicker, className)}
    >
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
        <ColorParts.Swatches
          className={styles.colorPresets}
          aria-label="Preset colors"
        >
          {presets.map(({ label, value }) => (
            <ColorParts.SwatchItem
              key={value}
              value={value}
              aria-label={label}
              className={styles.colorSwatch}
            />
          ))}
        </ColorParts.Swatches>
      ) : null}
      {options.name && <ColorParts.HiddenInput />}
    </ColorParts.Root>
  )
}
