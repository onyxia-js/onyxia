---
hype: 35
---

### Reuse grid filtering in custom controls

Call `getGridFilters(table).setSearch(query)` or `getGridColumnFilter(table, 'team')?.setValue('Design')` from app-owned controls. The shared bindings reset pagination and preserve selection.
