---
hype: 65
---

### Describe screenshots and videos alongside features

Describe real UI interactions in [Gallery recipes](../src/gallery/README.md). Agents can use `onyxia-gallery list --json` to find output paths. Run `onyxia-gallery serve` to browse saved media in a separate DevTools window.

```ts
import { gallery } from 'onyxia/gallery'

export default gallery('home', {
  welcome: { kind: 'shot', title: 'Welcome', open: '/' },
  settings: { kind: 'video', title: 'Settings', open: '/', play: [{ tap: { button: 'Settings' } }] },
})
```

#### Limitations

Agents supply PNGs and MP4s using platform capture tools.
