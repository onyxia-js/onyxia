---
hype: 24
---

### Clearer calendar and Select states

Calendar dates and month navigation use the control palette. Panda Select options keep their text readable in dark themes, distinguish disabled rows and highlight the option reached with the arrow keys.

```tsx
import { Calendar } from 'onyxia/controls'
import { createSelect } from 'onyxia/pandacss'
import { onyxiaCalendar, onyxiaSelect } from '../styled-system/recipes/index.mjs'

const Select = createSelect(onyxiaSelect)

export function Schedule() {
  return (
    <div className="dark" style={{ colorScheme: 'dark' }}>
      <Calendar className={onyxiaCalendar()} defaultValue="2026-05-18" />
      <Select
        label="Team"
        options={[
          { value: 'design', label: 'Design' },
          { value: 'research', label: 'Research' },
          { value: 'archive', label: 'Archive', disabled: true },
        ]}
      />
    </div>
  )
}
```

See the [Panda CSS guide](../src/pandacss/README.md).
