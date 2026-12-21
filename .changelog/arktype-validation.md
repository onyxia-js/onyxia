---
hype: 20
---

### Precompiled ArkType validation

Onyxia now precompiles its ArkType validators when building the package. The built-in json-render component definitions still compose into custom catalogs. Their prop validators no longer expose Zod composition methods such as `extend()`. Use `createOnyxiaCatalog` to add variant names to the built-in components.

```ts
import { createOnyxiaCatalog } from 'onyxia/json-render/catalog'

const catalog = createOnyxiaCatalog({ Stack: { card: 'app-card' } })
const result = catalog.validate({
  root: 'panel',
  elements: {
    panel: { type: 'Stack', props: { gap: 12, variant: 'card' }, children: [] },
  },
})
```

See the [json-render catalog guide](../src/json-render/catalog/README.md).
