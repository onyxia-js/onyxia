---
hype: 40
---

### Wait for dismissal in Gallery recipes

Use [`waitForAbsence`](https://github.com/onyxia-js/onyxia/blob/main/src/gallery/README.md#wait-for-a-sheet-to-close) to hold the next action until a sheet-specific target has zero visible matches, even when the underlying button is already visible.

```ts
import { gallery } from 'onyxia/gallery'

export default gallery('settings', {
  reopen: {
    kind: 'video', title: 'Reopen settings', open: '/',
    ready: { testId: 'settings-sheet' },
    play: [
      { tap: { button: 'Cancel' } },
      { waitForAbsence: { testId: 'settings-sheet' } },
      { tap: { button: 'Manage' } },
    ],
  },
})
```

#### Limitations

Drivers must implement `waitForAbsence` to replay this step. A missing or ambiguous scope cannot prove absence.
