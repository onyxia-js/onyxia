---
hype: 85
---

### New themed controls

See the [controls usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md).

Search for a single choice as you type with `Typeahead`, using local options or a debounced remote loader. Use `Tokenizer` with the same search options to select multiple values and remove them individually.

```tsx
import { Typeahead } from 'onyxia/controls'

export function CityField() {
  return <Typeahead label="City" options={[{ value: 'nyc', label: 'New York' }]} />
}
```

Select a day or an inclusive date range with an inline `Calendar`.

```tsx
import { Calendar } from 'onyxia/controls'

export function BookingCalendar() {
  return <Calendar mode="range" label="Stay" onValueChange={(range) => console.log(range)} />
}
```

Open the calendar from a `DateRangeInput` field to choose, clear, or apply a preset range.

```tsx
import { DateRangeInput } from 'onyxia/controls'

export function StayField() {
  return (
    <DateRangeInput
      label="Stay"
      presets={[
        { label: 'Holiday weekend', value: { start: '2026-12-24', end: '2026-12-27' } },
      ]}
    />
  )
}
```

Enter or paste a fixed-length verification code with `PinInput`.

```tsx
import { PinInput } from 'onyxia/controls'

export function CodeField({ verify }: { verify: (code: string) => void }) {
  return <PinInput label="Code" length={4} onComplete={verify} />
}
```

Collect whole or fractional ratings with `InputRating`.

```tsx
import { InputRating } from 'onyxia/controls'

export function ExperienceRating() {
  return <InputRating label="Experience" step={0.5} onValueChange={(score) => console.log(score)} />
}
```

Edit CSS colors with a `ColorPicker`, including a color area, channel sliders, and named presets.

```tsx
import { ColorPicker } from 'onyxia/controls'

export function BrandColor() {
  return <ColorPicker label="Brand color" defaultValue="#0088cc" showAlpha />
}
```

Show a link preview on hover or keyboard focus with `HoverCard`.

```tsx
import { HoverCard } from 'onyxia/controls'

export function AdaLink() {
  return <HoverCard href="/people/ada" content="Verification workflow maintainer">Ada</HoverCard>
}
```

Display a bounded measurement such as used storage with a circular `Meter`.

```tsx
import { Meter } from 'onyxia/controls'

export function StorageMeter({ used }: { used: number }) {
  return <Meter label="Storage used" value={used} max={10} showValue />
}
```

Use `CheckboxInput` for a labeled checkbox row with supporting text and mixed state. Use `CheckboxList` to group related choices and `RadioList` to pick one value.

```tsx
import { CheckboxInput } from 'onyxia/controls'

export function UpdatePreference() {
  return <CheckboxInput label="Product updates" description="Get an email when a new version ships." />
}
```

Use `Field` to theme the label, help text, and validation feedback of One form controls.

```tsx
import { Field } from 'onyxia/controls'
import { Input } from 'one/ui'

export function DisplayName() {
  return <Field label="Display name" name="displayName"><Input /></Field>
}
```

Show or hide a section with a themed `Collapsible` trigger or group related sections with `Accordion`.

```tsx
import { Collapsible } from 'onyxia/controls'

export function DeliveryDetails() {
  return <Collapsible trigger="Delivery details"><p>We send updates on Fridays.</p></Collapsible>
}
```

Host an app-owned picker in an anchored `ComplexSelector` field.

```tsx
import { ComplexSelector } from 'onyxia/controls'

export function ShippingSpeed() {
  return (
    <ComplexSelector label="Shipping speed" defaultValue="Standard" renderValue={(value) => value}>
      {({ select }) => <button type="button" onClick={() => void select('Express')}>Choose express</button>}
    </ComplexSelector>
  )
}
```
