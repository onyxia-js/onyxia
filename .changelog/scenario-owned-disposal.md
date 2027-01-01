---
hype: 35
---

### Clear a route’s own scenario on unmount

Call [`disposeAndClearOwned()`](https://github.com/onyxia-js/onyxia/blob/main/src/scenarios/README.md#release-a-routes-own-scenario) when a route unmounts to unregister its scenarios and stop any setup or session they own. If another route has activated a different definition with the same ID, its session keeps running.

```ts
import { useEffect } from 'react'
import { registerScenarios, type Scenario } from 'onyxia/scenarios'

export function useRouteScenario(scenario: Scenario) {
  useEffect(() => {
    const catalog = registerScenarios([scenario])
    return () => {
      void catalog.disposeAndClearOwned().catch(error => console.error(error))
    }
  }, [scenario])
}
```
