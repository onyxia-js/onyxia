---
hype: 15
---

### Keep native modal focus isolation working

UI SDK modal primitives can now activate focus isolation on One's native hosts when their owner document lacks browser-style selector methods and an `inert` setter. Native platform detection now installs this support even when document globals appear after module initialization. Dialogs can also restore focus and close when the native document body cannot query elements.

```tsx
import { dialog } from '@ui-sdk/core/dialog'
import { createParts } from 'onyxia/ui-sdk'

const Dialog = createParts(dialog, {
  trigger: 'button',
  content: 'div',
  title: 'h2',
  close: 'button',
})

export function Details() {
  return (
    <Dialog.Root>
      <Dialog.Trigger>Open details</Dialog.Trigger>
      <Dialog.Content>
        <Dialog.Title>Details</Dialog.Title>
        <Dialog.Close>Close</Dialog.Close>
      </Dialog.Content>
    </Dialog.Root>
  )
}
```

See the [UI SDK usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/ui-sdk/README.md) for primitive setup and composition.

#### Limitations

Requires the matching UI SDK peer dependencies. Native screen-reader behavior has not been qualified on physical devices.
