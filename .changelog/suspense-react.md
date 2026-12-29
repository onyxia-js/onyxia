---
hype: 25
---

### Load blocking assets on React 18

[Asset boundaries](https://github.com/onyxia-js/onyxia/blob/main/src/suspense/README.md) can now suspend and retry on React 18 without importing React 19's `use` hook.

```tsx
import { Suspense } from 'react'
import { BlockingImage } from 'onyxia/suspense'

function Cover() {
  return (
    <Suspense fallback={<p>Loading cover…</p>}>
      <BlockingImage src="/cover.jpg" alt="Album cover" />
    </Suspense>
  )
}
```
