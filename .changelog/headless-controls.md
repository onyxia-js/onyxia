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

Build your own tab strip with the same keyboard navigation and panel bindings as Tabs. The [controls guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#build-a-searchable-picker) also covers custom pickers and radio groups.

```tsx
import { useTabs } from 'onyxia/controls'

function Notes({ entries }: { entries: { value: string, label: string, text: string }[] }) {
  const tabs = useTabs({ label: 'Notes', options: entries })
  return (
    <section>
      <div {...tabs.listProps}>
        {entries.map(item => <button key={item.value} {...tabs.getTabProps(item)}>{item.label}</button>)}
      </div>
      {entries.map(item => tabs.shouldRenderPanel(item) && (
        <div key={item.value} {...tabs.getPanelProps(item)}>{item.text}</div>
      ))}
    </section>
  )
}
```

Compose a [sortable list](https://github.com/onyxia-js/onyxia/blob/main/src/sortable-list/README.md#bind-a-custom-viewport-and-rows) from your own viewport and row components.

```tsx
import { useState } from 'react'
import { useSortableList, useSortableRow, type SortableListState } from 'onyxia/sortable-list'

function Queue() {
  const [items, setItems] = useState(['Apple', 'Pear', 'Plum'])
  const list = useSortableList({ items, getId: item => item, onReorder: setItems })
  return (
    <ol ref={list.viewportRef} style={{ height: 240, overflowY: 'auto' }}>
      {list.indices.map(index => <Row key={list.ids[index]} list={list} index={index} />)}
    </ol>
  )
}

function Row({ list, index }: { list: SortableListState<string>, index: number }) {
  const row = useSortableRow(list, index)
  return (
    <li ref={row.rowRef} style={{ position: 'relative', top: row.layoutOffset }}>
      <div motion={row.motion}>
        <button type="button" {...row.handleProps}>Move {list.items[index]}</button>
        <button type="button" {...row.moveUpProps}>Up</button>
        <button type="button" {...row.moveDownProps}>Down</button>
      </div>
    </li>
  )
}
```

See the [controls guide](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md) and [power search guide](https://github.com/onyxia-js/onyxia/blob/main/src/power-search/README.md).
