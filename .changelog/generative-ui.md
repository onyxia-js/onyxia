---
hype: 68
---

### Use app commands and One views with generative UI

Expose selected commands as [AI SDK tools](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/ai-sdk/README.md). The SDK requests approval by default.

```ts
import { registerAppCommand } from 'onyxia/app-commands'
import { commandTool } from 'onyxia/app-commands/ai-sdk'

registerAppCommand({
  id: 'clock.read',
  title: 'Read UTC time',
  result: { fields: { now: { type: 'string' } } },
  run: () => ({ now: new Date().toISOString() }),
})
export const tools = { readClock: commandTool('clock.read') }
```

Check generated layouts with the [catalog](https://github.com/onyxia-js/onyxia/blob/main/src/json-render/catalog/README.md) and render them with app-owned classes and named variants in the [One registry](https://github.com/onyxia-js/onyxia/blob/main/src/json-render/README.md).

```tsx
import { JSONUIProvider, Renderer, type Spec } from '@json-render/react'
import { createOnyxiaRegistry } from 'onyxia/json-render'
import { createOnyxiaCatalog } from 'onyxia/json-render/catalog'

const variants = { Stack: { card: 'reportCard', inset: 'reportInset' } }
const onyxiaCatalog = createOnyxiaCatalog(variants)
const onyxiaRegistry = createOnyxiaRegistry({ classNames: { Stack: 'report' }, variants })

function Report({ spec }: { spec: Spec }) {
  if (!onyxiaCatalog.validate(spec).success) return null
  return (
    <JSONUIProvider registry={onyxiaRegistry}>
      <Renderer registry={onyxiaRegistry} spec={spec} />
    </JSONUIProvider>
  )
}
```

#### Limitations

Command tools execute in the process that registered the command. Recreate them when the registry changes.
