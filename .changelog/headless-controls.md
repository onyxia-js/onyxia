---
hype: 54
---

### Build custom controls with shared keyboard and selection behavior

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
    <fieldset {...field.rootProps}>
      <button {...field.triggerProps}>
        {field.summary || 'Choose dates'}
      </button>
      {field.open && <Calendar {...field.calendarProps} />}
    </fieldset>
  )
}
```

Custom suggestion fields now share keyboard navigation and accessible option bindings. **Behavior change** — `useTypeahead` automatically highlights the first enabled result, matching `Typeahead`.

```tsx
import { useTypeahead } from 'onyxia/controls'

function Cities() {
  const field = useTypeahead({ options: [{ value: 'nyc', label: 'New York' }] })
  return (
    <div {...field.rootProps}>
      <label {...field.labelProps}>City</label>
      <input {...field.inputProps} />
      {field.open && (
        <div {...field.listProps}>
          {field.results.map(city => (
            <div key={city.value} {...field.getOptionProps(city)}>{city.label}</div>
          ))}
        </div>
      )}
    </div>
  )
}
```

See the [controls guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) and [power search guide](https://github.com/onyxia-js/onyxia/blob/main/src/power-search/README.md).
