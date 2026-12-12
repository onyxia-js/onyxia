---
hype: 10
---

### Range slider types

Numeric range values now type-check for `Slider`, including uncontrolled defaults.

```tsx
import { Slider } from 'onyxia/controls'

function Budget() {
  return <Slider label="Budget" defaultValue={[20, 80]} />
}
```

See the [controls usage guide](../src/controls/README.md) for setup and more examples.

#### Limitations

None known.
