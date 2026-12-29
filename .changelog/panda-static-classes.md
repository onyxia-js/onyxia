---
hype: 35
---

### Bind static Panda classes directly

Pass a class string to `createButton` or `createControl` without wrapping it in a function. Recipes still infer typed variants.

```ts
import { TextInput } from 'onyxia/controls'
import { createButton, createControl } from 'onyxia/pandacss'
import { styles } from './sign-in.style'

export const Submit = createButton(styles.submit)
export const Field = createControl(TextInput, styles.field)
```

See the [Panda CSS guide](https://github.com/onyxia-js/onyxia/blob/main/src/pandacss/README.md#bind-static-classes-from-an-app-stylesheet) for the stylesheet and usage example.
