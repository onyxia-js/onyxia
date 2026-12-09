import { type MeterOptions, type MeterState, meter } from '@ui-sdk/core/meter'
import type { ReactNode } from 'react'
import { createParts } from '../ui-sdk/index'
import styles from './controls.module.css'
import { classNames } from './editors'

/** A bounded numeric reading and its circular presentation. */
export type MeterProps = Pick<
  MeterOptions,
  'value' | 'min' | 'max' | 'format' | 'locale' | 'getValueLabel'
> & {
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

const MeterParts = createParts(meter, {
  root: 'div',
  value: 'span',
})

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

  return (
    <MeterParts.Root
      {...options}
      aria-label={label}
      className={classNames(styles.meter, className)}
    >
      {(state) => (
        <>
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
          {showValue && (
            <MeterParts.Value>{(state) => state.text}</MeterParts.Value>
          )}
        </>
      )}
    </MeterParts.Root>
  )
}
