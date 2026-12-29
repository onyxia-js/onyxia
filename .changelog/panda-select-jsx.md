---
hype: 25
---

### Use Panda Select in React JSX

[Select bound to a Panda recipe](../src/pandacss/README.md) now returns a React element, so web apps can render it without a cast even when One resolves React types separately.

```tsx
import { createSelect } from 'onyxia/pandacss'
import { onyxiaSelect } from './styled-system/recipes/index.mjs'

const Select = createSelect(onyxiaSelect)

function Days({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Select label="Days" value={value} options={[{ value: '2', label: '2' }]} onValueChange={onChange} />
}
```
