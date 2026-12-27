---
hype: 65
---

### Describe screenshots and videos alongside features

Give the [gallery runner](../src/gallery/README.md) stable capture IDs and real UI interactions.

```ts
import { gallery } from 'onyxia/gallery'

export default gallery('home', {
  welcome: { kind: 'shot', title: 'Welcome', open: '/' },
  settings: { kind: 'video', title: 'Settings', open: '/', play: [{ tap: { button: 'Settings' } }] },
})
```

#### Limitations

Media capture requires a host driver. The DevTools runner targets web.
