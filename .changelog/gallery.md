---
hype: 65
---

### Define screenshot and video recipes alongside features

Define [Gallery recipes](https://github.com/onyxia-js/onyxia/blob/main/src/gallery/README.md) in a feature’s `*.gallery.ts` file and export them with `export default`. Use `within` to target a button or text inside a named region or dialog.

```ts
// src/home.gallery.ts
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

Share a journey with tests. Pass a checkpoint ID to `runGallery()` to stop there, or omit it to replay the whole journey. The driver supplies the value for `explanation` from a fixture.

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

List the output paths for capture agents, then serve the saved media and open **Window → Gallery** in desktop DevTools.

```sh
onyxia-gallery list --json
onyxia-gallery serve
```

#### Limitations

Recipes describe the steps. Agents use platform capture tools to save PNGs and MP4s.
