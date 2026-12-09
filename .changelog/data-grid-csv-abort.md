---
hype: 40
---

### Cancel local grid CSV exports

Pass the same `signal` to `streamGridCsv(table, { signal })` and `saveStreamAs(name, source, { signal })` so one Cancel action stops CSV generation and discards the partial save.
