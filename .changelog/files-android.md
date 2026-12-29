---
hype: 63
---

### Export documents on Android

[Files](https://github.com/onyxia-js/onyxia/blob/main/src/files/README.md) now opens the Android system document picker for exports. `saveAs()` reports success only after the destination stream closes.

```ts
import { saveAs } from 'onyxia/files'

const bytes = new TextEncoder().encode('Meeting notes')
const result = await saveAs('notes.txt', bytes, { mimeType: 'text/plain' })
```

#### Limitations

Export requires temporary space for the staged copy. Aborting while the picker is open takes effect when it returns.
