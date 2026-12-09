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
