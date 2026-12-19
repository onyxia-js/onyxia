---
hype: 54
---

### Build custom controls with React hooks

**Behavior change.** `useTypeahead` now highlights the first enabled result automatically, matching `Typeahead`. Use the [search field bindings](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#build-a-custom-search-surface) to keep keyboard navigation in your own markup.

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

The [color picker](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#build-custom-color-controls) now preserves exact RGB values when changing opacity or displaying a CSS color. Use `useColorPicker` to commit a change from your own button.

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
