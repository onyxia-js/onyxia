---
hype: 60
---

### Add native macOS system tray support

One macOS apps can create a native status item with app-owned menu actions, controlled checkboxes and radio groups, window visibility helpers, and a releasable residency hold. One's desktop config must set `lastWindowClosed: 'stay'` for the process to remain alive after its final window closes. Linux, Windows, web and mobile report tray support as unavailable. See the [tray usage guide](../src/tray/README.md).

```ts
import { createTray, getTrayAvailability } from 'onyxia/tray'
import { openWindow } from 'one/desktop'

const support = await getTrayAvailability()
if (support.available) {
  const tray = await createTray({
    id: 'workspace',
    icon: { type: 'named', name: 'tray.full' },
    onActivate: () => void openWindow('main'),
  })
  // Later, call await tray.destroy().
}
```

#### Limitations

- Tray support is macOS only and requires a One native app build with the Swift source-module bridge. Other targets report unavailable.
- Keeping the process alive after its last window closes requires `lastWindowClosed: 'stay'` and a residency handle. Native icon and menu rendering cannot be styled by the package.
- Hide-on-close needs caller code in `onCloseRequest`; One does not currently expose a package API to hide windows automatically on close.
