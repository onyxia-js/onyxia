---
hype: 52
---

### Use Onyxia components without UI SDK

Controls, the command palette, lightbox, power search, and DevTools now use React and One directly. Dialogs, alerts, sheets, menus, popovers, and tooltips keep your app’s CSS across hosts. The `onyxia/ui-sdk` export and its `createParts` helper have been removed. Replace mapped parts with controls from `onyxia/controls` or compose One elements with React state. You can remove `@ui-sdk/core` and `@ui-sdk/react` if your app has no other uses for them.

This changes the experimental APIs that previously inherited SDK props. Check custom render callbacks, change details, and toast queues against the [controls guide](../src/controls/README.md) and [palette guide](../src/app-commands/palette/README.md).

Style a sheet with your app’s CSS and enable haptic feedback at snap points. Pull down to dismiss once the content has scrolled to the top.

```tsx
import { BottomSheet } from 'onyxia/controls'

function Details({ className }: { className: string }) {
  return (
    <BottomSheet trigger="Details" title="Photo details" className={className}
      snapPoints={[0.4, 0.8]} defaultSnapPoint={0.4} snapHaptics>
      <p>Image size: 640 × 400</p>
    </BottomSheet>
  )
}
```

[Animate the backdrop and surface](../src/controls/README.md#animate-surfaces-and-individual-parts) from the same progress value. Enable `animateSize` to smooth out height changes as options appear.

```tsx
import { Dialog } from 'onyxia/controls'
import { useState } from 'react'

function Options() {
  const [more, setMore] = useState(false)
  return (
    <Dialog trigger="Options" title="Options" animateSize
      motion={({ openProgress }) => ({
        backdrop: { opacity: openProgress },
        surface: { scale: openProgress },
      })}>
      <button onClick={() => setMore(!more)}>Toggle advanced options</button>
      {more && <input aria-label="Custom name" />}
    </Dialog>
  )
}
```

Slide notifications up and let people swipe right to dismiss them.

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
