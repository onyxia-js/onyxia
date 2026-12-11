---
hype: 75
---

### Render controls with Onyxia-owned surfaces

Onyxia controls now render custom HTML and CSS across hosts while using shared UI SDK behavior. Menus, dialogs, sheets, date and time fields, and notifications do not rely on One's skin or platform UI. See the [controls guide](../src/controls/README.md) for setup and examples.

Compatibility: `CheckboxInput` now uses the native `onChange` event. `Dialog` accepts `dialog` or `sheet` presentation instead of One's adaptive presentation. `BottomSheet` no longer accepts One snap points, and `ToastViewport` now requires an Onyxia toaster from `createToaster`.

```tsx
import { CheckboxInput } from 'onyxia/controls'

export function UpdatePreference({
  checked,
  setChecked,
}: {
  checked: boolean
  setChecked: (checked: boolean) => void
}) {
  return (
    <CheckboxInput
      label="Product updates"
      checked={checked}
      onChange={(event) => setChecked(event.currentTarget.checked)}
    />
  )
}
```

#### Limitations

- Surfaces use Onyxia HTML and CSS instead of One's native platform menus, dialogs, and sheets.
- `ToastViewport` must be connected to a toaster created with `createToaster`.
