import { preview } from '@onyxia-js/devtools/preview'
import { Meter } from 'onyxia/controls'
import { useTweak } from 'onyxia/tweaks'

const meter = preview(Meter)

export const Storage = meter({ label: 'Storage used', value: 35, showLabel: true, showValue: true })
export const Full = meter({ label: 'Storage full', value: 100, showLabel: true, showValue: true })

export function Adjustable() {
  const size = useTweak(48, { name: 'Diameter', input: { type: 'number', min: 24, max: 96 } })
  return <Meter label="Battery charge" value={72} size={size} showLabel showValue />
}
