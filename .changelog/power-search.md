---
hype: 75
---

### Build structured search filters

Use `PowerSearch` to compose, edit, and remove field/operator filters while your app owns the query and results.

```tsx
import { PowerSearch, type PowerSearchFilter } from 'onyxia/power-search'

export function IssueFilters({
  filters,
  onChange,
}: {
  filters: readonly PowerSearchFilter[]
  onChange: (filters: readonly PowerSearchFilter[]) => void
}) {
  return (
    <PowerSearch
      config={{
        fields: [{
          key: 'title',
          label: 'Title',
          operators: [{ key: 'contains', label: 'contains', kind: 'text' }],
        }],
      }}
      filters={filters}
      onChange={onChange}
    />
  )
}
```

See the [power search usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/power-search/README.md).
