---
hype: 35
---

### Clear a route’s own scenario on unmount

A [scenario registration](https://github.com/onyxia-js/onyxia/blob/main/src/scenarios/README.md#release-a-routes-own-scenario) can now unregister its definitions and stop pending setup or an active session that uses one of them. A different definition with the same ID keeps running. Existing `dispose()` calls still unregister only.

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
