---
hype: 68
---

### Reproduce app states with typed sample responses

Use [scenarios](https://github.com/onyxia-js/onyxia/blob/main/src/scenarios/README.md) to supply sample responses for async operations during a run. Register [DevTools commands](https://github.com/onyxia-js/onyxia/blob/main/src/scenarios/app-commands/README.md) and reference the same definition from a [Gallery recipe](https://github.com/onyxia-js/onyxia/blob/main/src/gallery/README.md#select-a-scenario-before-navigation).

```ts
import { boundary, defineScenario, registerScenarios } from 'onyxia/scenarios'
import { registerScenarioCommands } from 'onyxia/scenarios/app-commands'
import { gallery } from 'onyxia/gallery'

const feed = boundary('news', {
  async load() {
    return (await fetch('/api/headline')).text()
  },
})
const news = defineScenario({
  id: 'news',
  setup({ mock }) {
    mock(feed, { load: 'Morning news' })
  },
})
const catalog = registerScenarios([news])
const controls = registerScenarioCommands()
const entries = gallery('reader', {
  home: { title: 'News', kind: 'shot', open: '/', scenario: news },
})
```

#### Limitations

Overrides apply only to operations wrapped with `boundary()`. Each JavaScript realm can run one scenario at a time. The app must register the scenario so Gallery can activate it by ID.
