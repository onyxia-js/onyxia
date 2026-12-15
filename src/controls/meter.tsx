type MeterState = { min: number; max: number; value: number; percent: number; text: string }

import type { ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

/** A bounded numeric reading and its circular presentation. */
export type MeterProps = {
  /** Controlled value. */
  value: number
  /** Lower bound. */
  min?: number
  /** Upper bound. */
  max?: number
  /** Number formatting options. */
  format?: Intl.NumberFormatOptions
  /** Locale for display formatting. */
  locale?: string
  /** Formats the accessible value. */
  getValueLabel?: (value: number, state: MeterState) => string

  /** Accessible name of the measured quantity. */
  label: string
  /** Shows the label alongside the ring. */
  showLabel?: boolean
  /** Shows the formatted reading alongside the ring. */
  showValue?: boolean
  /** Ring diameter in CSS pixels. Defaults to 36. */
  size?: number
  /** Ring stroke width in CSS pixels. Defaults to 4. */
  strokeWidth?: number
  /** CSS color of the filled arc. */
  color?: string
  /** CSS color of the unfilled ring. */
  trackColor?: string
  /** Extra CSS class on the outer meter. */
  className?: string
  /** Replaces the ring with presentation based on the reading and percentage. */
  renderIndicator?: (state: MeterState) => ReactNode
}

/** A circular gauge for a measured value within a known range. */
export function Meter({
  label,
  showLabel,
  showValue,
  size = 36,
  strokeWidth = 4,
  color,
  trackColor,
  className,
  renderIndicator,
  ...options
}: MeterProps) {
  const diameter = Number.isFinite(size) && size > 0 ? size : 36
  const stroke =
    Number.isFinite(strokeWidth) && strokeWidth > 0
      ? Math.min(strokeWidth, diameter / 2)
      : Math.min(4, diameter / 2)

  const center = diameter / 2
  const radius = center - stroke / 2
  const circumference = 2 * Math.PI * radius

  const { min = 0, max = 100 } = options
  const value = Math.max(min, Math.min(max, options.value))
  const percent = max > min ? ((value - min) * 100) / (max - min) : 0
  const text = options.format
    ? new Intl.NumberFormat(options.locale, options.format).format(value)
    : new Intl.NumberFormat(options.locale, { style: 'percent' }).format(percent / 100)

  const state = { min, max, value, percent, text }

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={options.getValueLabel?.(value, state) ?? text}
      className={cx(styles.meter, className)}
    >
      {renderIndicator ? (
        renderIndicator(state)
      ) : (
        <svg
          width={diameter}
          height={diameter}
          viewBox={`0 0 ${diameter} ${diameter}`}
          fill="none"
          aria-hidden
        >
          <circle
            className={styles.meterTrack}
            cx={center}
            cy={center}
            r={radius}
            style={trackColor ? { stroke: trackColor } : undefined}
            strokeWidth={stroke}
          />
          <circle
            className={styles.meterFill}
            cx={center}
            cy={center}
            r={radius}
            style={color ? { stroke: color } : undefined}
            strokeWidth={stroke}
            strokeDasharray={`${(state.percent / 100) * circumference} ${circumference}`}
            transform={`rotate(-90 ${center} ${center})`}
          />
        </svg>
      )}
      {showLabel && <span aria-hidden>{label}</span>}
      {showValue && <span>{text}</span>}
    </div>
  )
}
