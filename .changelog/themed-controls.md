---
hype: 85
---

### New themed controls

Search for a single choice as you type with `Typeahead`, using local options or a debounced remote loader. Use `Tokenizer` with the same search options to select multiple values and remove them individually.

```tsx
import { Typeahead } from 'onyxia/controls'

export function CityField() {
  return <Typeahead label="City" options={[{ value: 'nyc', label: 'New York' }]} />
}
```

See the [controls usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md).
