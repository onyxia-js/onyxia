---
hype: 68
---

### Reproduce app states with typed sample responses

Use [scenarios](../src/scenarios/README.md) to override async operations for a run. Register [DevTools commands](../src/scenarios/app-commands/README.md) or reference the same definition from a [Gallery recipe](../src/gallery/README.md#select-a-scenario-before-navigation).

```ts
import { boundary, createScenarioRuntime, defineScenario } from 'onyxia/scenarios'
import { registerScenarioCommands } from 'onyxia/scenarios/app-commands'
import { gallery } from 'onyxia/gallery'

const load = boundary(async () => (await fetch('/api/headline')).text())
const news = defineScenario({ id: 'news', setup({ mock }) { mock(load, 'Morning news') } })
const runtime = createScenarioRuntime({ scenarios: [news] })
const controls = registerScenarioCommands(runtime)
const entries = gallery('reader', {
  home: { title: 'News', kind: 'shot', open: '/', scenario: news },
})
```

#### Limitations

Only wrapped operations are isolated. One runtime can own a module instance at a time. The web runner needs an app-owned request adapter.
