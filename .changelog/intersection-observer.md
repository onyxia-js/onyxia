---
hype: 35
---

### Observe element visibility

Track an element against a viewport or ancestor using a headless React hook or a shared observer. See the [usage guide](../src/intersection-observer/README.md) for setup and entries.

```tsx
import { useVisibilityObserver } from 'onyxia/intersection-observer'

function Item() {
  const { ref, isIntersecting } = useVisibilityObserver({ threshold: 0.5 })
  return <div ref={ref}>{isIntersecting ? 'Visible' : 'Hidden'}</div>
}
```

#### Limitations

Requires a host intersection observer. Native geometry and delivery have not been verified on every One host; vertical percentage root margins differ in the inspected native source. Use pixel margins for consistent behavior.
