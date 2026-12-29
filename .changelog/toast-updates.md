---
hype: 22
---

### Let completed notifications expire

Changing a [toast](../src/controls/README.md) type now applies the new duration and announcement priority unless you supplied your own.

```ts
import { createToaster } from 'onyxia/controls'

const toaster = createToaster()
const id = toaster.loading('Saving')
toaster.update(id, { type: 'success', title: 'Saved' })
```
