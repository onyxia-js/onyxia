---
hype: 40
---

### Migrate filter values in saved grid queries

Pass `migrateColumnFilter: (id, value) => convertLegacyFilter(id, value)` to `resolveGridQuery` to convert a saved value before validation. A converted filter restores to page one.
