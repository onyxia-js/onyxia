---
hype: 55
---

### Capture and review multi-step flows in Gallery

Use [`waitForAbsence`](https://github.com/onyxia-js/onyxia/blob/main/src/gallery/README.md#wait-for-a-sheet-to-close) to wait until the settings sheet disappears before tapping **Manage** again. This works even when the button stays visible behind the sheet.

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

To [review a failed export and its retry](https://github.com/onyxia-js/onyxia/blob/main/devtools/docs/gallery.md#review-devtools-in-gallery), run the DevTools example from the repository. Choose **Open Gallery**, search for `export` and open a screenshot. **Fit width** stays on as you step through the results.

```sh
cd devtools
bun run gallery:capture
bun run gallery:serve --appearance dark
```

#### Limitations

Drivers must implement `waitForAbsence` to replay this step. A missing or ambiguous scope cannot prove absence.
