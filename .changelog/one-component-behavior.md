---
hype: 52
---

### Use Onyxia components without UI SDK

Controls, the command palette, lightbox, power search, and DevTools now use React and One directly. Apps that only use these components can remove the UI SDK peers. The optional `onyxia/ui-sdk` adapter still requires them.

This changes the experimental APIs that previously inherited SDK props. Check custom render callbacks, change details, and toast queues against the [controls guide](../src/controls/README.md) and [palette guide](../src/app-commands/palette/README.md). Create notification queues through Onyxia.

```tsx
import { createToaster, ToastViewport } from 'onyxia/controls'
import { useState } from 'react'

function SaveNotice() {
  const [toaster] = useState(() => createToaster())
  return (
    <>
      <button onClick={() => toaster.success('Saved')}>Show confirmation</button>
      <ToastViewport toaster={toaster} />
    </>
  )
}
```

#### Limitations

One may use system presentation for dialogs, menus, and sheets. The host controls styling on those surfaces.
