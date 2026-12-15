---
hype: 54
---

### Build custom filters, tokens, color editors, date ranges and PIN fields

Use `usePowerSearch` for filter drafts and validation, `useTokenizer` for multiple selections and suggestions, and `useColorPicker` for color previews and commits. Custom children can share a picker's state through `useColorPickerContext()`. The picker now preserves exact RGB values when displaying a CSS color or changing opacity.

```tsx
import { useColorPicker } from 'onyxia/controls'

function Accent({ save }: { save: (value: string) => void }) {
  const color = useColorPicker({ defaultValue: '#0088cc', onValueCommit: save })
  return (
    <button type="button" onClick={() => color.setAlpha(0.5, true)}>
      Save {color.hex} at half opacity
    </button>
  )
}
```

Use `useDateRangeInput` to share limits between preset buttons and the calendar. Use `usePinInput` for custom code slots backed by one input with paste and autofill support.

```tsx
import { Calendar, useDateRangeInput } from 'onyxia/controls'

function StayDates() {
  const field = useDateRangeInput({ minDays: 2 })
  return (
    <section>
      <button type="button" ref={field.trigger} onClick={field.toggle}>
        {field.summary || 'Choose dates'}
      </button>
      {field.open && <Calendar {...field.calendarProps} />}
    </section>
  )
}
```

See the [controls guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) and [power search guide](https://github.com/onyxia-js/onyxia/blob/main/src/power-search/README.md).
