---
hype: 52
---

### Use Onyxia components without UI SDK

Controls, the command palette, lightbox, power search, and DevTools now use React and One directly. Dialogs, alerts, sheets, menus, popovers, and tooltips keep your app’s CSS across hosts. The `onyxia/ui-sdk` export and its `createParts` helper have been removed. Replace mapped parts with controls from `onyxia/controls` or compose One elements with React state. You can remove `@ui-sdk/core` and `@ui-sdk/react` if your app has no other uses for them.

This changes the experimental APIs that previously inherited SDK props. Check custom render callbacks, change details, and toast queues against the [controls guide](../src/controls/README.md) and [palette guide](../src/app-commands/palette/README.md).

[Animate individual parts](../src/controls/README.md#animate-surfaces-and-individual-parts) with One values. Pull down anywhere on a bottom sheet to dismiss it. Scrollable content moves first until it reaches the top. Overlays follow Polish preferences and can reverse during exit. Use `motion={false}` for immediate dismissal.

- Dialogs, sheets, and command palettes follow the software keyboard. Escape closes the top dialog first.
- Choose a motion preset, animate changing content height with `animateSize`, or enable sheet feedback with `snapHaptics`.
- Swipe away a notification or pull down a compact palette to dismiss it.

```tsx
import { createToaster, ToastViewport } from 'onyxia/controls'
import { useState } from 'react'

function SaveNotice() {
  const [toaster] = useState(() => createToaster())
  return (
    <>
      <button onClick={() => toaster.success('Saved')}>Show confirmation</button>
      <ToastViewport toaster={toaster} swipe="right" motion={{ preset: 'slideUp' }} />
    </>
  )
}
```

#### Limitations

On the web, a drag that begins before One finishes loading its gesture runtime can be missed. The close button remains available.
