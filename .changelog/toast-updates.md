---
hype: 22
---

### Let loading toasts expire after success

Changing the type of a [toast](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#show-toast-notifications) now applies the new type’s default duration and announcement priority. Explicit overrides still take precedence.

```ts
import { createToaster } from 'onyxia/controls'

const toaster = createToaster()
const id = toaster.loading('Saving')
toaster.update(id, { type: 'success', title: 'Saved' })
```
