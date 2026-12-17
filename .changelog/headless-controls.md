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

Use the same graph coordinates as the easing editor when dragging a custom XY handle. The second argument to `useXYPad` supplies the graph and decides when a drag may start.

```tsx
import { useRef } from 'react'
import { useXYPad } from 'onyxia/controls'

function Graph({ busy }: { busy: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const axis = { min: 0, max: 100, step: 1 }
  const pad = useXYPad({ label: 'Position', xAxis: axis, yAxis: axis },
    { ref, begin: () => !busy })
  return (
    <div ref={ref} style={{ position: 'relative', width: 240, height: 160 }}>
      <button {...pad.surfaceProps} style={{
        ...pad.surfaceProps.style, position: 'absolute',
        left: pad.point.x + '%', top: pad.point.y + '%',
      }}>Move</button>
    </div>
  )
}
```

See the [controls guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) and [power search guide](https://github.com/onyxia-js/onyxia/blob/main/src/power-search/README.md).
