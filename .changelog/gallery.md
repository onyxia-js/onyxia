---
hype: 65
---

### Describe screenshots and videos alongside features

Describe real UI interactions in [Gallery recipes](../src/gallery/README.md). Use `within` to match text or buttons inside a named dialog or region. Agents can use `onyxia-gallery list --json` to find output paths. Run `onyxia-gallery serve` to browse saved media in a separate DevTools window.

```ts
import { gallery } from 'onyxia/gallery'

export default gallery('home', {
  welcome: { kind: 'shot', title: 'Welcome', open: '/' },
  settings: {
    kind: 'video', title: 'Settings', open: '/',
    play: [
      { tap: { button: 'Settings', within: { region: 'Account' } } },
      { wait: { text: 'Appearance', within: { dialog: 'Settings' } } },
    ],
  },
})
```

Default-export `*.gallery.ts` files directly. Share checkpoint actions with tests and replay a whole journey once or stop at a stable ID. Drivers resolve named inputs from fixtures.

```ts
// src/member/appeal.gallery.ts
import { journey, runGallery, type GalleryDriver } from 'onyxia/gallery'

const shots = journey('member', { open: '/appeal' }, {
  form: { title: 'Appeal form' },
  draft: { play: [{ fill: { testId: 'appeal-explanation' }, input: 'explanation' }] },
})
export default shots

export function review(driver: GalleryDriver) {
  return runGallery(shots, driver, 'member.draft')
}
```

#### Limitations

Agents supply PNGs and MP4s using platform capture tools.
